import { createHash, randomBytes, randomInt } from "node:crypto";

export const hashToken = (value: string): string =>
  createHash("sha256").update(value, "utf8").digest("hex");

export const newToken = (bytes = 32): string =>
  randomBytes(bytes).toString("base64url");

export function shuffled<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function createDerangement(ids: readonly string[]): Map<string, string> {
  if (ids.length < 2) {
    throw new Error("At least two participants are required.");
  }

  for (let attempt = 0; attempt < 1_000; attempt += 1) {
    const recipients = shuffled(ids);
    if (recipients.every((recipient, index) => recipient !== ids[index])) {
      return new Map(ids.map((giver, index) => [giver, recipients[index]]));
    }
  }

  throw new Error("Unable to create a valid draw.");
}

export const eventKey = (eventId: string) => ({
  PK: `EVENT#${eventId}`,
  SK: "EVENT" as const,
});

export const participantKey = (eventId: string, participantId: string) => ({
  PK: `EVENT#${eventId}`,
  SK: `PARTICIPANT#${participantId}`,
});

export function expiryFor(exchangeDate: string, retentionDays = 7): number {
  const exchange = new Date(`${exchangeDate}T23:59:59Z`);
  if (Number.isNaN(exchange.valueOf())) {
    throw new Error("Exchange date must be YYYY-MM-DD.");
  }
  return Math.floor(exchange.valueOf() / 1_000) + retentionDays * 86_400;
}
