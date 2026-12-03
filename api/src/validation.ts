import type { ParticipantProfile } from "./types.js";

const text = (value: unknown, maxLength: number): string => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
};

const textArray = (value: unknown, maxItems: number, maxLength: number): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .slice(0, maxItems)
    .map((item) => text(item, maxLength))
    .filter(Boolean);
};

export function validateProfile(value: unknown): ParticipantProfile {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const decks = Array.isArray(input.currentDecks)
    ? input.currentDecks.slice(0, 10).map((entry) => {
        const deck = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
        return { name: text(deck.name, 120), link: text(deck.link, 500) };
      }).filter((deck) => deck.name)
    : [];

  const profile: ParticipantProfile = {
    magicLove: text(input.magicLove, 2_000),
    playstyles: textArray(input.playstyles, 20, 80),
    favoriteDeck: text(input.favoriteDeck, 2_000),
    currentDecks: decks,
    wantedSingles: text(input.wantedSingles, 2_000),
    wishlistLinks: text(input.wishlistLinks, 2_000),
    surpriseSingles: text(input.surpriseSingles, 120),
    giftTypes: textArray(input.giftTypes, 20, 100),
    giftFocus: text(input.giftFocus, 120),
    productPreferences: text(input.productPreferences, 2_000),
    shirtSize: text(input.shirtSize, 40),
    customGifts: text(input.customGifts, 120),
    avoid: text(input.avoid, 2_000),
    personalClue: text(input.personalClue, 2_000),
  };

  if (!profile.magicLove || !profile.favoriteDeck || profile.giftTypes.length === 0) {
    throw new Error("Favorite Magic interests, favorite deck, and gift types are required.");
  }

  return profile;
}

export function validateBootstrap(value: unknown) {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const participants = textArray(input.participants, 12, 80);
  const title = text(input.title, 100);
  const exchangeDate = text(input.exchangeDate, 10);
  const budget = Number(input.budget);

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(exchangeDate)) {
    throw new Error("Title and a valid exchange date are required.");
  }
  if (participants.length < 2 || new Set(participants.map((name) => name.toLowerCase())).size !== participants.length) {
    throw new Error("Provide at least two uniquely named participants.");
  }
  if (!Number.isFinite(budget) || budget < 1 || budget > 1_000) {
    throw new Error("Budget must be between 1 and 1000.");
  }

  return { title, exchangeDate, budget, participants };
}
