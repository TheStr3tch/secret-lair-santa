import assert from "node:assert/strict";
import test from "node:test";
import { validateBootstrap, validateProfile } from "../src/validation.js";

test("Magic interests accept three mana colors including Colorless", () => {
  const base = { magicInterests: ["Favorite colors", "Card artwork"], favoriteDeck: "Mathas", giftTypes: ["Singles"] };
  assert.deepEqual(validateProfile({ ...base, favoriteColors: ["White", "Black", "Colorless"] }).favoriteColors, ["White", "Black", "Colorless"]);
  assert.throws(() => validateProfile({ ...base, favoriteColors: ["White", "Blue", "Black", "Red"] }), /up to three/);
  assert.throws(() => validateProfile({ ...base, favoriteColors: [] }), /at least one/);
  assert.deepEqual(validateProfile({ ...base, magicInterests: ["Card artwork"], favoriteColors: ["White"] }).favoriteColors, []);
});

test("Magic resources are optional, preserve descriptions, and reject unsafe URLs", () => {
  const base = { magicLove: "Commander", favoriteDeck: "Mathas", giftTypes: ["Singles"] };
  assert.deepEqual(validateProfile(base).resources, []);
  const resource = { platform: "Scryfall", url: "https://scryfall.com/search?q=knight", description: "Upgrade ideas" };
  assert.deepEqual(validateProfile({ ...base, resources: [resource] }).resources, [resource]);
  assert.throws(() => validateProfile({ ...base, resources: [{ ...resource, url: "javascript:alert(1)" }] }), /valid HTTP/);
});

test("validateBootstrap accepts six unique participants", () => {
  const result = validateBootstrap({
    title: "Secret Lair Santa",
    exchangeDate: "2026-12-20",
    budget: 50,
    exchangeMode: "HYBRID",
    participants: ["A", "B", "C", "D", "E", "F"],
  });
  assert.equal(result.participants.length, 6);
  assert.equal(result.budget, 50);
  assert.equal(result.exchangeMode, "HYBRID");
});

test("validateBootstrap rejects duplicate names regardless of case", () => {
  assert.throws(() => validateBootstrap({
    title: "Secret Lair Santa",
    exchangeDate: "2026-12-20",
    budget: 50,
    exchangeMode: "IN_PERSON",
    participants: ["Alex", "alex"],
  }), /uniquely named/);
});

test("validateBootstrap supports groups up to fifty participants", () => {
  const result = validateBootstrap({
    title: "Big Pod Santa",
    exchangeDate: "2026-12-20",
    budget: 75,
    exchangeMode: "MAIL",
    participants: Array.from({ length: 50 }, (_, index) => `Player ${index + 1}`),
  });
  assert.equal(result.participants.length, 50);
});

test("validateBootstrap rejects groups larger than fifty participants", () => {
  assert.throws(() => validateBootstrap({
    title: "Too Big Santa",
    exchangeDate: "2026-12-20",
    budget: 75,
    exchangeMode: "MAIL",
    participants: Array.from({ length: 51 }, (_, index) => `Player ${index + 1}`),
  }), /3 and 50/);
});

test("validateProfile keeps structured fields and trims oversized input", () => {
  const result = validateProfile({
    magicLove: " Commander politics ",
    favoriteDeck: " Mathas ",
    giftTypes: ["Singles", "Playmats"],
    playstyles: ["Politics"],
    currentDecks: [{ name: "Bounties", link: "https://example.com/deck" }],
  });
  assert.equal(result.magicLove, "Commander politics");
  assert.deepEqual(result.giftTypes, ["Singles", "Playmats"]);
  assert.equal(result.currentDecks[0].name, "Bounties");
});

test("validateProfile requires the minimum shopping clues", () => {
  assert.throws(() => validateProfile({}), /required/);
});

test("validateProfile requires an address for hybrid and mail exchanges", () => {
  const base = {
    magicLove: "Commander",
    favoriteDeck: "Mathas",
    giftTypes: ["Singles"],
  };
  assert.throws(() => validateProfile(base, true), /mailing address/);
  const result = validateProfile({
    ...base,
    mailingAddress: {
      recipientName: "Alex Example",
      addressLine1: "123 Main Street",
      city: "Arlington",
      stateOrProvince: "VA",
      postalCode: "22202",
      country: "United States",
    },
  }, true);
  assert.equal(result.mailingAddress?.postalCode, "22202");
});
