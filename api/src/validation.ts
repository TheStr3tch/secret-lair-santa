import type { ExchangeMode, ParticipantProfile } from "./types.js";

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

const exchangeModes = new Set<ExchangeMode>(["IN_PERSON", "HYBRID", "MAIL"]);

export function validateProfile(value: unknown, addressRequired = false): ParticipantProfile {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const decks = Array.isArray(input.currentDecks)
    ? input.currentDecks.slice(0, 10).map((entry) => {
        const deck = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
        return { name: text(deck.name, 120), link: text(deck.link, 500) };
      }).filter((deck) => deck.name)
    : [];

  const rawAddress = input.mailingAddress && typeof input.mailingAddress === "object"
    ? input.mailingAddress as Record<string, unknown>
    : {};
  const mailingAddress = {
    recipientName: text(rawAddress.recipientName, 120),
    addressLine1: text(rawAddress.addressLine1, 160),
    addressLine2: text(rawAddress.addressLine2, 160),
    city: text(rawAddress.city, 100),
    stateOrProvince: text(rawAddress.stateOrProvince, 100),
    postalCode: text(rawAddress.postalCode, 32),
    country: text(rawAddress.country, 100),
    deliveryNotes: text(rawAddress.deliveryNotes, 500),
  };

  const profile: ParticipantProfile = {
    magicInterests: [...new Set(textArray(input.magicInterests, 20, 80))].filter(interest => ["Favorite colors", "Creature types and typal decks", "Lore and storytelling", "Card artwork", "Planes and settings", "Legendary creatures and characters", "Deckbuilding and brewing", "Unusual mechanics", "Collecting and alternate printings", "Social interaction and game nights", "Other"].includes(interest)),
    resources: Array.isArray(input.resources) ? input.resources.slice(0, 10).flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const url = text(entry.url, 500);
      if (!url) return [];
      try {
        const parsed = new URL(url);
        if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      } catch { throw new Error("Provide a valid HTTP or HTTPS resource link."); }
      return [{ platform: text(entry.platform, 40) || "Other", url, description: text(entry.description, 200) }];
    }) : [],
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
    ...(addressRequired || mailingAddress.addressLine1 ? { mailingAddress } : {}),
  };

  const colors = [...new Set(textArray(input.favoriteColors, 20, 20))];
  if (colors.length > 3 || colors.some(color => !["White", "Blue", "Black", "Red", "Green", "Colorless"].includes(color))) throw new Error("Choose up to three valid favorite mana colors.");
  profile.favoriteColors = profile.magicInterests?.includes("Favorite colors") ? colors : [];
  if (profile.magicInterests?.includes("Favorite colors") && !colors.length) throw new Error("Choose at least one favorite mana color.");
  if (!(profile.magicLove || profile.magicInterests?.length) || !profile.favoriteDeck || profile.giftTypes.length === 0) {
    throw new Error("Favorite Magic interests, favorite deck, and gift types are required.");
  }
  if (addressRequired && (!mailingAddress.recipientName || !mailingAddress.addressLine1 ||
      !mailingAddress.city || !mailingAddress.stateOrProvince || !mailingAddress.postalCode ||
      !mailingAddress.country)) {
    throw new Error("A complete mailing address is required for this exchange.");
  }

  return profile;
}

export function validateBootstrap(value: unknown) {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const participantInput = Array.isArray(input.participants) ? input.participants : [];
  const participants = textArray(input.participants, 50, 80);
  const title = text(input.title, 100);
  const exchangeDate = text(input.exchangeDate, 10);
  const budget = Number(input.budget);
  const exchangeMode = text(input.exchangeMode, 20) as ExchangeMode;

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(exchangeDate)) {
    throw new Error("Title and a valid exchange date are required.");
  }
  if (!exchangeModes.has(exchangeMode)) {
    throw new Error("Choose a valid exchange mode.");
  }
  if (participantInput.length > 50 || participants.length < 3 || new Set(participants.map((name) => name.toLowerCase())).size !== participants.length) {
    throw new Error("Provide between 3 and 50 uniquely named participants.");
  }
  if (!Number.isFinite(budget) || budget < 1 || budget > 1_000) {
    throw new Error("Budget must be between 1 and 1000.");
  }

  return { title, exchangeDate, budget, exchangeMode, participants };
}
