import assert from "node:assert/strict";
import test from "node:test";
import { validateBootstrap, validateProfile } from "../src/validation.js";

test("validateBootstrap accepts six unique participants", () => {
  const result = validateBootstrap({
    title: "Secret Lair Santa",
    exchangeDate: "2026-12-20",
    budget: 50,
    participants: ["A", "B", "C", "D", "E", "F"],
  });
  assert.equal(result.participants.length, 6);
  assert.equal(result.budget, 50);
});

test("validateBootstrap rejects duplicate names regardless of case", () => {
  assert.throws(() => validateBootstrap({
    title: "Secret Lair Santa",
    exchangeDate: "2026-12-20",
    budget: 50,
    participants: ["Alex", "alex"],
  }), /uniquely named/);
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
