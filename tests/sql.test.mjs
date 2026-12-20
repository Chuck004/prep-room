import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("V7 migration, household boundary, stale concurrent writes, atomic rollback, transfer and audit", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
 create role authenticated; create role anon;
 create schema auth;
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 grant usage on schema auth to authenticated;
 set app.uid='11111111-1111-1111-1111-111111111111';
 create table household_members(user_id uuid primary key);
 insert into household_members values(auth.uid());
 create table inventory(id bigint generated always as identity primary key,name text, q numeric, loc text, date text,unit text,pack integer,note text);
 insert into inventory(name,q,loc) values ('Beans',3,'S1'),('Rice',4,'S2');
 create table stock_targets(name text,unit text,daily numeric,days int);
 create table stock_history(id int);
 grant select,insert,update on inventory,stock_targets to authenticated;
 grant select on household_members,stock_history to authenticated;
 `);
  for (const table of [
    "household_members",
    "inventory",
    "stock_history",
    "stock_targets",
  ])
    await db.exec(
      "alter table " +
        table +
        " enable row level security;create policy fixture on " +
        table +
        " for all to authenticated using(true)",
    );
  await db.exec(readFileSync("db/v8.sql", "utf8"));
  await db.exec("set role authenticated");
  const apply = (xs) =>
    db.query("select prep_apply($1::jsonb)", [JSON.stringify(xs)]);
  const read = async () =>
    (await db.query("select q::float from inventory order by id")).rows.map(
      (r) => r.q,
    );
  assert.deepEqual(await read(), [3, 4]);
  const x = { id: 1, revision: 0, q: 0 },
    y = { id: 2, revision: 0, q: 1 };
  const results = await Promise.allSettled([apply([y]), apply([y])]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  await assert.rejects(apply([x, y]), /Stock changed/);
  await assert.rejects(apply([{ ...x, q: -1 }]), /Invalid quantity/);
  assert.deepEqual(await read(), [3, 1]);
  await apply([{ ...x, q: 2, to: "Kitchen" }]);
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
  await db.exec("reset role");
  await db.exec(readFileSync("db/rollback.sql", "utf8"));
  assert.deepEqual(await read(), [0, 1, 2]);
});
