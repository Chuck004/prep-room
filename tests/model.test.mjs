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
  locationUpdate,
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
    [1, 1, 1, 1, 1, 2, 1, 0],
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

test("Location changes preserve batch keys and home reserve classification", () => {
  const map = { T7: "Camping", Trailer: "Off site" };
  for (const name of ["", "  ", "All", " camper ".repeat(12), "t7", "Camping  ", "Trailer"])
    assert.equal(locationUpdate(map, "", name, "home"), null);
  for (const kind of ["home", "away"]) {
    const add = locationUpdate(map, "", " Spare   room ", kind);
    assert.equal(add.name, "Spare room");
    const batch = { ...r, loc: add.id };
    const names = { ...map, [add.id]: add.name };
    assert.equal(locationUpdate(names, "", "spare ROOM", kind), null);
    const rename = locationUpdate(names, add.id, "Store", "home");
    assert.equal(batch.loc, rename.id);
    assert.equal(usable(batch, "2026-12-20"), kind === "home");
  }
  assert.deepEqual(locationUpdate(map, "T7", "Baby kit", "home"),
    { id: "T7", name: "Baby kit" });
});

test("Reserve products only open matching home batches, while expiry covers all locations", () => {
  const rows = [
    { ...r, id: 1, date: "2026-12-20" },
    { ...r, id: 2, date: "2027-03-20", loc: "Trailer" },
    { ...r, id: 3, date: "2027-03-21", loc: "away:unit" },
    { ...r, id: 4, q: null, name: "Milk", date: null },
    { ...r, id: 5, date: "2026-12-19" },
    { ...r, id: 6, q: 0, date: null },
    { ...r, id: 7, date: null },
  ];
  const d = dashboard(rows, [], "2026-12-20", "2027-03-20", 1);
  const ids = (name) => d[name].flat().map((batch) => batch.id);
  assert.equal(d["Reserve products"].length, 1);
  assert.deepEqual(ids("Reserve products"), [1, 7]);
  assert.deepEqual(ids("Expired"), [5]);
  assert.deepEqual(ids("Expiring soon"), [1, 2]);
  assert.deepEqual(ids("Unknown quantities"), [4]);
  assert.deepEqual(ids("Undated batches"), [4, 7]);
});
