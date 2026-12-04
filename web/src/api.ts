import type { EventSummary, ExchangeMode, ParticipantProfile } from "./types";

const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const result = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...options.headers,
    },
  });
  const body = await result.json().catch(() => ({}));
  if (!result.ok) throw new Error(body.error || "The request failed.");
  return body as T;
};

const participantHeaders = (token: string) => ({ authorization: `Bearer ${token}` });
const organizerHeaders = (token: string) => ({ "x-organizer-token": token });

export const api = {
  deleteExchange: (token: string) => request<{ deleted: true }>("/api/admin/event", { method: "DELETE", headers: organizerHeaders(token) }),
  event: () => request<EventSummary>("/api/event"),
  bootstrap: (secret: string, body: unknown) => request<{
    organizerToken: string;
    claims: Array<{ name: string; participantId: string; claimCode: string }>;
  }>("/api/bootstrap", {
    method: "POST",
    headers: { "x-bootstrap-secret": secret },
    body: JSON.stringify(body),
  }),
  claim: (participantId: string, claimCode: string) => request<{ participantToken: string; name: string }>("/api/claim", {
    method: "POST",
    body: JSON.stringify({ participantId, claimCode }),
  }),
  me: (token: string) => request<{
    participantId: string;
    name: string;
    completed: boolean;
    profile: ParticipantProfile | null;
    exchangeMode: ExchangeMode;
    addressRequired: boolean;
  }>("/api/me", {
    headers: participantHeaders(token),
  }),
  saveProfile: (token: string, profile: ParticipantProfile) => request<{ saved: true }>("/api/me", {
    method: "PUT",
    headers: participantHeaders(token),
    body: JSON.stringify(profile),
  }),
  recipient: (token: string) => request<{ name: string; profile: ParticipantProfile }>("/api/recipient", {
    headers: participantHeaders(token),
  }),
  organizerStatus: (token: string) => request<{
    event: EventSummary["event"] & { drawnAt?: string };
    participants: NonNullable<EventSummary["participants"]>;
  }>("/api/admin/status", { headers: organizerHeaders(token) }),
  draw: (token: string) => request<{ drawn: true; drawnAt: string }>("/api/admin/draw", {
    method: "POST",
    headers: organizerHeaders(token),
  }),
  resetParticipantLink: (token: string, participantId: string) => request<{
    participantId: string;
    name: string;
    participantToken: string;
  }>(`/api/admin/participants/${encodeURIComponent(participantId)}/reset-link`, {
    method: "POST",
    headers: organizerHeaders(token),
  }),
};
