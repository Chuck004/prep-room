import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("V7 migration, household boundary, stale concurrent writes, atomic rollback, transfer and audit", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(readFileSync("tests/fixture.sql", "utf8"));
  await db.exec(readFileSync("db/v8.sql", "utf8"));
  await db.exec(readFileSync("db/pending.sql", "utf8"));
  await db.exec("set role authenticated");
  const apply = (xs) =>
    db.query("select prep_apply($1::jsonb)", [JSON.stringify(xs)]);
  const read = async () =>
    (await db.query("select q::float from inventory order by id")).rows.map(
      (r) => r.q,
    );
  const request = async (id, changes, cancel = false) =>
    (
      await db.query("select prep_submit(auth.uid(),$1,$2,$3) as result", [
        "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa" + id,
        JSON.stringify(changes),
        cancel,
      ])
    ).rows[0].result;
  assert.deepEqual(await read(), [3, 4]);
  const x = { id: 1, revision: 0, q: 0 },
    y = { id: 2, revision: 0, q: 1 };
  const results = await Promise.allSettled([apply([y]), apply([y])]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  await assert.rejects(request(1, [x, y]), /Stock changed/);
  assert.equal((await db.query("select * from prep_receipts")).rows.length, 0);
  assert.equal(await request(1, [x, y], true), "cancelled");
  assert.equal(await request(1, [x, y]), "cancelled");
  await assert.rejects(apply([{ ...x, q: -1 }]), /Invalid quantity/);
  assert.deepEqual(await read(), [3, 1]);
  const transfer = [{ ...x, q: 2, to: "Kitchen" }];
  await request(2, transfer); // lost response after commit
  assert.equal(await request(2, transfer), "applied");
  assert.equal(await request(2, transfer, true), "applied");
  await assert.rejects(request(2, [x]), /reused/);
  await assert.rejects(
    db.exec("delete from prep_receipts"),
    /permission denied/,
  );
  await assert.rejects(
    db.exec(
      "select prep_submit('22222222-2222-2222-2222-222222222222',gen_random_uuid(),'[]')",
    ),
    /Membership required/,
  );

  assert.deepEqual(await read(), [1, 1, 2]);
  await apply([{ ...x, revision: 1 }]);
  assert.deepEqual(await read(), [0, 1, 2]);
  await db.exec("update prep_plan set settings='{}'");
  assert.equal((await db.query("select * from prep_events")).rows.length, 5);
  await db.exec("set app.uid='22222222-2222-2222-2222-222222222222'");
  assert.deepEqual(await read(), []);
  await assert.rejects(apply([x]), /Membership required/);
  for (const table of ["prep_plan", "prep_events"])
    assert.equal((await db.query("select * from " + table)).rows.length, 0);
  await assert.rejects(request(3, [x]), /Membership required/);
  await db.exec("reset role");
  await db.exec(readFileSync("db/pending-rollback.sql", "utf8"));
  await db.exec("set role authenticated");
  await assert.rejects(request(2, transfer), /permission denied/);
  await db.exec("reset role");
  await db.exec(readFileSync("db/pending-resume.sql", "utf8"));
  await db.exec(
    "set role authenticated; set app.uid='11111111-1111-1111-1111-111111111111'",
  );
  assert.equal(await request(2, transfer), "applied");
  await db.exec("reset role");
  await db.exec(readFileSync("db/pending-rollback.sql", "utf8"));
  await db.exec(readFileSync("db/rollback.sql", "utf8"));
  assert.deepEqual(await read(), [0, 1, 2]);
});
