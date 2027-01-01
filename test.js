import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, packet, snapshot, cases } from "./web/core.js";
import { guide, phrases } from "./web/languages.js";
const src = { version: 1, revision: 1, hold: false };
const c = cases[0],
  p = snapshot(1, c.code, src),
  s = snapshot(2, c.code, src);
const state = {
  consent: true,
  review: "fixture",
  policy: p,
  supply: s,
  attached: ["order", "note"],
  events: [],
};
for (const [i, missing] of [
  ["Visit summary"],
  ["Stock unavailable"],
  [],
  ["Formulary exception"],
].entries()) {
  const r = cases[i];
  test(r.id, () =>
    assert.deepEqual(
      evaluate(r, snapshot(1, r.code, src), snapshot(2, r.code, src), r.docs)
        .issues,
      missing,
    ),
  );
}
test("version change blocks previously reviewed packet", () =>
  assert.throws(() =>
    packet(c, {
      ...state,
      policy: snapshot(1, c.code, { ...src, version: 2 }),
    }),
  ));
test("wrong service rejected", () =>
  assert.throws(() => evaluate(c, p, { ...s, code: "RX-03" }, [])));
test("staff review is mandatory", () =>
  assert.throws(() => packet(c, { ...state, review: null })));
test("revocation blocks export", () =>
  assert.throws(() => packet(c, { ...state, consent: false })));
test("shortage blocks export", () =>
  assert.throws(() => packet(c, { ...state, supply: { ...s, stock: 0 } })));
test("simulated bundle includes only required documents", () =>
  assert.equal(packet(c, state).entry.length, 3));
for (const [i, t] of phrases.entries())
  test(t[0], () => {
    assert.equal(t.length, 12);
    assert.ok(guide(i, ["Visit summary"]).includes(t[7]));
    assert.equal(guide(i, []), t[3]);
    assert.ok(guide(i, ["Stock unavailable"]).includes(t[5]));
  });
