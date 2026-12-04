const PARTICIPANT_TOKEN = "sls-participant-token";
const ORGANIZER_TOKEN = "sls-organizer-token";

export const storage = {
  clear: () => { localStorage.removeItem(PARTICIPANT_TOKEN); localStorage.removeItem(ORGANIZER_TOKEN); },
  participantToken: () => localStorage.getItem(PARTICIPANT_TOKEN) ?? "",
  saveParticipantToken: (token: string) => localStorage.setItem(PARTICIPANT_TOKEN, token),
  organizerToken: () => localStorage.getItem(ORGANIZER_TOKEN) ?? "",
  saveOrganizerToken: (token: string) => localStorage.setItem(ORGANIZER_TOKEN, token),
};
