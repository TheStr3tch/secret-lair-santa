export type EventState = "OPEN" | "DRAWN";
export type ExchangeMode = "IN_PERSON" | "HYBRID" | "MAIL";

export interface EventRecord {
  PK: string;
  SK: "EVENT";
  entityType: "event";
  eventId: string;
  title: string;
  exchangeDate: string;
  budget: number;
  exchangeMode: ExchangeMode;
  state: EventState;
  participantCount: number;
  organizerTokenHash: string;
  createdAt: string;
  drawnAt?: string;
  expiresAt: number;
}

export interface DeckEntry {
  name: string;
  link?: string;
}

export interface MailingAddress {
  recipientName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  country: string;
  deliveryNotes: string;
}

export interface ParticipantProfile {
  magicInterests?: string[];
  favoriteColors?: string[];
  resources?: Array<{ platform: string; url: string; description: string }>;
  magicLove: string;
  playstyles: string[];
  favoriteDeck: string;
  currentDecks: DeckEntry[];
  wantedSingles: string;
  wishlistLinks: string;
  surpriseSingles: string;
  giftTypes: string[];
  giftFocus: string;
  productPreferences: string;
  shirtSize: string;
  customGifts: string;
  avoid: string;
  personalClue: string;
  mailingAddress?: MailingAddress;
}

export interface ParticipantRecord {
  PK: string;
  SK: string;
  entityType: "participant";
  eventId: string;
  participantId: string;
  name: string;
  claimCodeHash?: string;
  participantTokenHash?: string;
  claimedAt?: string;
  completedAt?: string;
  profile?: ParticipantProfile;
  assignedRecipientId?: string;
  expiresAt: number;
}

export interface PublicParticipant {
  participantId: string;
  name: string;
  claimed: boolean;
  completed: boolean;
}
