import assert from "node:assert/strict";
import test from "node:test";
import { createDerangement, expiryFor, hashToken } from "../src/domain.js";

test("hashToken is stable and does not expose the source", () => {
  const value = "private-token";
  assert.equal(hashToken(value), hashToken(value));
  assert.notEqual(hashToken(value), value);
});

test("createDerangement assigns every participant exactly once without self draws", () => {
  const ids = ["a", "b", "c", "d", "e", "f"];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const draw = createDerangement(ids);
    assert.equal(draw.size, ids.length);
    assert.deepEqual(new Set(draw.values()), new Set(ids));
    for (const id of ids) assert.notEqual(draw.get(id), id);
  }
});

test("expiryFor retains data seven days beyond the exchange", () => {
  const expiry = expiryFor("2026-12-20", 7);
  assert.equal(new Date(expiry * 1_000).toISOString(), "2026-12-27T23:59:59.000Z");
});
