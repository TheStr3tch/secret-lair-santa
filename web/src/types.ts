export interface DeckEntry {
  name: string;
  link?: string;
}

export interface ParticipantProfile {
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
}

export interface EventSummary {
  configured: boolean;
  event?: {
    title: string;
    exchangeDate: string;
    budget: number;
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
};
