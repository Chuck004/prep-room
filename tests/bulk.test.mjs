import test from "node:test";
import assert from "node:assert/strict";
import { transferSelection, payload } from "../pending.mjs";

const locations = { T7: "Camping", Trailer: "Off site", "away:store": "Storage" };
const a = { loc: "T7", id: 1, q: 2, revision: 4 };
const b = { ...a, id: 2, q: 1 };
const rows = [a, b];
const move = (selected, to = "Trailer", basket = new Map()) =>
  transferSelection(rows, basket, selected, "T7", to, locations);

test("T7 to Trailer stages a single request and preserves original stock and draft", () => {
  const old = new Map([[3, { patch: { id: 3, q: 4, revision: 1 } }]]);
  const draft = move(rows, "Trailer", old);
  assert.equal(old.size, 1);
  assert.equal(a.loc, "T7");
  assert.deepEqual(payload("owner", "request", draft, false).changes, [
    old.get(3).patch,
    { id: 1, revision: 4, q: 2, to: "Trailer" },
    { id: 2, revision: 4, q: 1, to: "Trailer" },
  ]);
  assert.equal(move([b], "away:store").get(2).patch.to, "away:store");
});

test("Invalid batches or destinations never partly stage", () => {
  for (const dest of ["T7", "", "missing"]) assert.throws(() => move(rows, dest));
  for (const selection of [[], [a, a], [a, { ...b, revision: 3 }], [a, { ...b, q: 2 }]])
    assert.throws(() => move(selection));
  const old = move([b]);
  assert.throws(() => move(rows, "Trailer", old));
  assert.equal(old.size, 1);
  for (const q of [0, null, -1]) {
    const invalid = [a, { ...b, q }];
    assert.throws(() => transferSelection(invalid, new Map(), invalid, "T7", "Trailer", locations));
  }
  const many = Array.from({ length: 501 }, (_, id) => ({ ...a, id }));
  assert.throws(() => transferSelection(many, new Map(), many, "T7", "Trailer", locations));
});
