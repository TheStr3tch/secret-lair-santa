import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  createDerangement,
  eventKey,
  expiryFor,
  hashToken,
  newToken,
  participantKey,
} from "./domain.js";
import type { EventRecord, ParticipantRecord, PublicParticipant } from "./types.js";
import { validateBootstrap, validateProfile } from "./validation.js";

const TABLE_NAME = process.env.TABLE_NAME ?? "";
const EVENT_ID = process.env.EVENT_ID ?? "secret-lair-santa";
const BOOTSTRAP_SECRET_HASH = process.env.BOOTSTRAP_SECRET_HASH ?? "";
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

class HttpError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
  }
}

const response = (statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  },
  body: JSON.stringify(body),
});

const parseBody = (event: APIGatewayProxyEventV2): unknown => {
  if (!event.body) return {};
  if (event.body.length > 32_000) throw new HttpError(413, "Request is too large.");
  try {
    return JSON.parse(event.body);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
};

const headerToken = (event: APIGatewayProxyEventV2, name = "authorization"): string => {
  const raw = event.headers[name] ?? "";
  return name === "authorization" ? raw.replace(/^Bearer\s+/i, "").trim() : raw.trim();
};

async function getEvent(): Promise<EventRecord | undefined> {
  const result = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: eventKey(EVENT_ID) }));
  return result.Item as EventRecord | undefined;
}

async function listParticipants(): Promise<ParticipantRecord[]> {
  const result = await db.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
    ExpressionAttributeValues: {
      ":pk": `EVENT#${EVENT_ID}`,
      ":prefix": "PARTICIPANT#",
    },
  }));
  return (result.Items ?? []) as ParticipantRecord[];
}

async function requireParticipant(event: APIGatewayProxyEventV2): Promise<ParticipantRecord> {
  const token = headerToken(event);
  if (!token) throw new HttpError(401, "Your private participant link is required.");
  const tokenHash = hashToken(token);
  const participant = (await listParticipants()).find((item) => item.participantTokenHash === tokenHash);
  if (!participant) throw new HttpError(401, "This participant link is invalid or expired.");
  return participant;
}

async function requireOrganizer(event: APIGatewayProxyEventV2): Promise<EventRecord> {
  const currentEvent = await getEvent();
  if (!currentEvent) throw new HttpError(404, "The exchange has not been created.");
  const token = headerToken(event, "x-organizer-token");
  if (!token || hashToken(token) !== currentEvent.organizerTokenHash) {
    throw new HttpError(401, "Organizer access is required.");
  }
  return currentEvent;
}

const publicParticipant = (item: ParticipantRecord): PublicParticipant => ({
  participantId: item.participantId,
  name: item.name,
  claimed: Boolean(item.participantTokenHash),
  completed: Boolean(item.completedAt),
});

async function publicEvent() {
  const currentEvent = await getEvent();
  if (!currentEvent) return response(200, { configured: false });
  return response(200, {
    configured: true,
    event: {
      title: currentEvent.title,
      exchangeDate: currentEvent.exchangeDate,
      budget: currentEvent.budget,
      exchangeMode: currentEvent.exchangeMode,
      state: currentEvent.state,
    },
  });
}

async function bootstrap(event: APIGatewayProxyEventV2) {
  if (!BOOTSTRAP_SECRET_HASH) throw new HttpError(503, "Bootstrap is not configured.");
  const secret = headerToken(event, "x-bootstrap-secret");
  if (!secret || hashToken(secret) !== BOOTSTRAP_SECRET_HASH) {
    throw new HttpError(401, "The bootstrap secret is invalid.");
  }
  if (await getEvent()) throw new HttpError(409, "The exchange has already been created.");

  const input = validateBootstrap(parseBody(event));
  const organizerToken = newToken();
  const createdAt = new Date().toISOString();
  const expiresAt = expiryFor(input.exchangeDate);
  const eventRecord: EventRecord = {
    ...eventKey(EVENT_ID),
    entityType: "event",
    eventId: EVENT_ID,
    title: input.title,
    exchangeDate: input.exchangeDate,
    budget: input.budget,
    exchangeMode: input.exchangeMode,
    state: "OPEN",
    participantCount: input.participants.length,
    organizerTokenHash: hashToken(organizerToken),
    createdAt,
    expiresAt,
  };

  const claims = input.participants.map((name, index) => {
    const participantId = `p${index + 1}-${newToken(3)}`;
    const claimCode = newToken(12);
    const record: ParticipantRecord = {
      ...participantKey(EVENT_ID, participantId),
      entityType: "participant",
      eventId: EVENT_ID,
      participantId,
      name,
      claimCodeHash: hashToken(claimCode),
      expiresAt,
    };
    return { name, participantId, claimCode, record };
  });

  await db.send(new TransactWriteCommand({
    TransactItems: [
      {
        Put: {
          TableName: TABLE_NAME,
          Item: eventRecord,
          ConditionExpression: "attribute_not_exists(PK)",
        },
      },
      ...claims.map(({ record }) => ({
        Put: { TableName: TABLE_NAME, Item: record, ConditionExpression: "attribute_not_exists(PK)" },
      })),
    ],
  }));

  return response(201, {
    organizerToken,
    claims: claims.map(({ name, participantId, claimCode }) => ({ name, participantId, claimCode })),
  });
}

async function claim(event: APIGatewayProxyEventV2) {
  const body = parseBody(event) as Record<string, unknown>;
  const participantId = typeof body.participantId === "string" ? body.participantId : "";
  const claimCode = typeof body.claimCode === "string" ? body.claimCode : "";
  if (!participantId || !claimCode) throw new HttpError(400, "Participant and claim code are required.");

  const key = participantKey(EVENT_ID, participantId);
  const current = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: key }));
  const participant = current.Item as ParticipantRecord | undefined;
  const claimHash = hashToken(claimCode);
  if (participant?.participantTokenHash === claimHash) {
    return response(200, { participantToken: claimCode, name: participant.name });
  }
  if (!participant?.claimCodeHash || participant.claimCodeHash !== claimHash) {
    throw new HttpError(401, "This claim link is invalid or has already been used.");
  }

  try {
    await db.send(new UpdateCommand({
      TableName: TABLE_NAME,
      Key: key,
      UpdateExpression: "SET participantTokenHash = :token, claimedAt = :now REMOVE claimCodeHash",
      ConditionExpression: "claimCodeHash = :claim AND attribute_not_exists(participantTokenHash)",
      ExpressionAttributeValues: {
        ":token": claimHash,
        ":now": new Date().toISOString(),
        ":claim": claimHash,
      },
    }));
  } catch {
    throw new HttpError(409, "This participant has already been claimed.");
  }

  return response(200, { participantToken: claimCode, name: participant.name });
}

async function myProfile(event: APIGatewayProxyEventV2) {
  const participant = await requireParticipant(event);
  const currentEvent = await getEvent();
  return response(200, {
    participantId: participant.participantId,
    name: participant.name,
    completed: Boolean(participant.completedAt),
    profile: participant.profile ?? null,
    exchangeMode: currentEvent?.exchangeMode ?? "IN_PERSON",
    addressRequired: currentEvent?.exchangeMode === "HYBRID" || currentEvent?.exchangeMode === "MAIL",
  });
}

async function saveProfile(event: APIGatewayProxyEventV2) {
  const participant = await requireParticipant(event);
  const currentEvent = await getEvent();
  if (currentEvent?.state !== "OPEN") throw new HttpError(409, "Profiles are locked after the draw.");
  const addressRequired = currentEvent.exchangeMode === "HYBRID" || currentEvent.exchangeMode === "MAIL";
  const profile = validateProfile(parseBody(event), addressRequired);
  const completedAt = new Date().toISOString();

  await db.send(new UpdateCommand({
    TableName: TABLE_NAME,
    Key: participantKey(EVENT_ID, participant.participantId),
    UpdateExpression: "SET #profile = :profile, completedAt = :completedAt",
    ExpressionAttributeNames: { "#profile": "profile" },
    ExpressionAttributeValues: { ":profile": profile, ":completedAt": completedAt },
  }));
  return response(200, { saved: true, completedAt });
}

async function organizerStatus(event: APIGatewayProxyEventV2) {
  const currentEvent = await requireOrganizer(event);
  const participants = (await listParticipants())
    .map(publicParticipant)
    .sort((a, b) => a.name.localeCompare(b.name));
  return response(200, {
    event: {
      title: currentEvent.title,
      exchangeDate: currentEvent.exchangeDate,
      budget: currentEvent.budget,
      exchangeMode: currentEvent.exchangeMode,
      state: currentEvent.state,
      drawnAt: currentEvent.drawnAt,
    },
    participants,
  });
}

async function resetParticipantLink(event: APIGatewayProxyEventV2, participantId: string) {
  await requireOrganizer(event);
  const key = participantKey(EVENT_ID, participantId);
  const current = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: key }));
  const participant = current.Item as ParticipantRecord | undefined;
  if (!participant) throw new HttpError(404, "Participant not found.");

  const participantToken = newToken();
  await db.send(new UpdateCommand({
    TableName: TABLE_NAME,
    Key: key,
    UpdateExpression: "SET participantTokenHash = :token, claimedAt = :now REMOVE claimCodeHash",
    ExpressionAttributeValues: {
      ":token": hashToken(participantToken),
      ":now": new Date().toISOString(),
    },
  }));

  return response(200, { participantId, name: participant.name, participantToken });
}

async function drawNames(event: APIGatewayProxyEventV2) {
  const currentEvent = await requireOrganizer(event);
  if (currentEvent.state === "DRAWN") throw new HttpError(409, "Names have already been drawn.");
  const participants = await listParticipants();
  if (participants.length !== currentEvent.participantCount || participants.some((item) => !item.completedAt)) {
    throw new HttpError(409, "Every participant must complete their profile before the draw.");
  }

  const ids = participants.map((item) => item.participantId);
  const assignments = createDerangement(ids);
  const drawnAt = new Date().toISOString();
  await db.send(new TransactWriteCommand({
    TransactItems: [
      {
        Update: {
          TableName: TABLE_NAME,
          Key: eventKey(EVENT_ID),
          UpdateExpression: "SET #state = :drawn, drawnAt = :drawnAt",
          ConditionExpression: "#state = :open",
          ExpressionAttributeNames: { "#state": "state" },
          ExpressionAttributeValues: { ":drawn": "DRAWN", ":open": "OPEN", ":drawnAt": drawnAt },
        },
      },
      ...ids.map((giverId) => ({
        Update: {
          TableName: TABLE_NAME,
          Key: participantKey(EVENT_ID, giverId),
          UpdateExpression: "SET assignedRecipientId = :recipient",
          ConditionExpression: "attribute_not_exists(assignedRecipientId)",
          ExpressionAttributeValues: { ":recipient": assignments.get(giverId) },
        },
      })),
    ],
  }));

  return response(200, { drawn: true, drawnAt });
}

async function recipientProfile(event: APIGatewayProxyEventV2) {
  const participant = await requireParticipant(event);
  if (!participant.assignedRecipientId) throw new HttpError(409, "Names have not been drawn yet.");
  const result = await db.send(new GetCommand({
    TableName: TABLE_NAME,
    Key: participantKey(EVENT_ID, participant.assignedRecipientId),
  }));
  const recipient = result.Item as ParticipantRecord | undefined;
  if (!recipient?.profile) throw new HttpError(404, "Your recipient profile is unavailable.");
  return response(200, { name: recipient.name, profile: recipient.profile });
}

async function deleteExchange(event: APIGatewayProxyEventV2) {
  await requireOrganizer(event);
  const participants = await listParticipants();
  const keys = [eventKey(EVENT_ID), ...participants.map((item) => participantKey(EVENT_ID, item.participantId))];
  for (let index = 0; index < keys.length; index += 25) {
    let pending = keys.slice(index, index + 25).map((Key) => ({ DeleteRequest: { Key } }));
    do {
      const result = await db.send(new BatchWriteCommand({
        RequestItems: { [TABLE_NAME]: pending },
      }));
      pending = (result.UnprocessedItems?.[TABLE_NAME] ?? []) as typeof pending;
    } while (pending.length > 0);
  }
  return response(200, { deleted: true });
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  if (!TABLE_NAME) return response(503, { error: "Server configuration is incomplete." });
  const method = event.requestContext.http.method;
  const path = event.rawPath.replace(/\/$/, "") || "/";

  try {
    if (method === "GET" && path === "/api/event") return await publicEvent();
    if (method === "POST" && path === "/api/bootstrap") return await bootstrap(event);
    if (method === "POST" && path === "/api/claim") return await claim(event);
    if (method === "GET" && path === "/api/me") return await myProfile(event);
    if (method === "PUT" && path === "/api/me") return await saveProfile(event);
    if (method === "GET" && path === "/api/recipient") return await recipientProfile(event);
    if (method === "GET" && path === "/api/admin/status") return await organizerStatus(event);
    if (method === "POST" && path === "/api/admin/draw") return await drawNames(event);
    const resetLinkMatch = path.match(/^\/api\/admin\/participants\/([^/]+)\/reset-link$/);
    if (method === "POST" && resetLinkMatch) {
      return await resetParticipantLink(event, decodeURIComponent(resetLinkMatch[1]));
    }
    if (method === "DELETE" && path === "/api/admin/event") return await deleteExchange(event);
    return response(404, { error: "Route not found." });
  } catch (error) {
    if (error instanceof HttpError) return response(error.statusCode, { error: error.message });
    if (error instanceof Error && ["Title", "Provide", "Budget", "Favorite", "Exchange", "Choose", "A complete"].some((prefix) => error.message.startsWith(prefix))) {
      return response(400, { error: error.message });
    }
    console.error("Request failed", { method, path, errorName: error instanceof Error ? error.name : "Unknown" });
    return response(500, { error: "Something went wrong. Please try again." });
  }
}
