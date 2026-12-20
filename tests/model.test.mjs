import test from "node:test";
import assert from "node:assert/strict";
import {
  groups,
  change,
  active,
  dashboard,
  end,
  same,
  usable,
} from "../model.mjs";
const r = {
  name: "Beans",
  unit: "tin",
  date: "2028-02",
  loc: "S1",
  q: 2,
  pack: 4,
};
test("FEFO across locations, leap months and unknown dates", () => {
  assert.equal(end(r.date), "2028-02-29");
  assert.equal(end("2027-02-29"), "");
  const first = { ...r, loc: "T1", date: "2028-02-02" };
  const [g, h] = groups([{ ...r, date: null }, r, first, { ...r, unit: "g" }]);
  assert.equal(g[0], first);
  assert.equal(g[2].date, null);
  assert.equal(h.length, 1);
});
test("count unknown, accumulate basket, archive without mutation", () => {
  assert.equal(change({ ...r, q: null }, 3, true).q, 3);
  assert.throws(() => change(r, -3));
  assert.equal(active(change(r, -1, false, change(r, -1).q)), false);
  assert.equal(r.q, 2);
  assert.ok(active({ ...r, q: null }));
  assert.equal(change({ ...r, q: 0.3 }, -0.1).q, 0.2);
});
test("restock recognition respects unit, pack and opened state", () => {
  assert.ok(same(r, { ...r, name: " beans " }));
  for (const diff of [
    { unit: "kg" },
    { pack: 6 },
    { details: { opened: "2026-01-01" } },
  ])
    assert.ok(!same(r, { ...r, ...diff }));
});
test("dashboard drill-down boundaries and reserve target", () => {
  const rows = [
    r,
    { ...r, date: "2028-02-01" },
    { ...r, q: null, date: null },
    { ...r, q: 0, name: "Tea" },
  ];
  const d = dashboard(
    rows,
    [{ ...r, daily: 1, days: 3 }],
    "2028-02-02",
    "2028-02-29",
    1,
  );
  assert.deepEqual(
    Object.values(d).map((x) => x.length),
    [1, 1, 1, 2, 1, 0],
  );
  assert.equal(d["Expiring soon"][0], r);
  assert.ok(!usable({ ...r, loc: "Kitchen" }, "2028-01-01"));
});

test("Trailer stock stays visible but does not count towards home reserves", () => {
  const away = { ...r, loc: "Trailer" };
  assert.ok(active(away));
  assert.equal(usable(away, "2026-12-20"), false);
  assert.ok(usable({ ...away, loc: "T7" }, "2026-12-20"));
});
