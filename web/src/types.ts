export interface DeckEntry {
  name: string;
  link?: string;
}

export type ExchangeMode = "IN_PERSON" | "HYBRID" | "MAIL";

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

export interface EventSummary {
  configured: boolean;
  event?: {
    title: string;
    exchangeDate: string;
    budget: number;
    exchangeMode: ExchangeMode;
    state: "OPEN" | "DRAWN";
  };
  participants?: Array<{
    participantId: string;
    name: string;
    claimed: boolean;
    completed: boolean;
  }>;
}

export const emptyProfile: ParticipantProfile = {
  magicInterests: [],
  favoriteColors: [],
  resources: [],
  magicLove: "",
  playstyles: [],
  favoriteDeck: "",
  currentDecks: [{ name: "", link: "" }],
  wantedSingles: "",
  wishlistLinks: "",
  surpriseSingles: "",
  giftTypes: [],
  giftFocus: "",
  productPreferences: "",
  shirtSize: "",
  customGifts: "",
  avoid: "",
  personalClue: "",
  mailingAddress: {
    recipientName: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    stateOrProvince: "",
    postalCode: "",
    country: "United States",
    deliveryNotes: "",
  },
};
