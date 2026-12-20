#!/usr/bin/env bash
# Disposable private PostgreSQL cluster only. No inherited connection settings.
set -euo pipefail
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGDATABASE PGUSER PGPASSWORD PGPASSFILE PGOPTIONS
umask 077
root=$(mktemp -d)
export PGHOST="$root" PGPORT=5432
initdb -D "$root/data" -A trust --no-locale -E UTF8 >"$root/init.log"
pg_ctl -D "$root/data" -l "$root/log" -o "-k $root -c listen_addresses=''" start
trap 'pg_ctl -D "$root/data" stop; echo "Disposable fixture files in $root"' EXIT
sql(){ psql -X -v ON_ERROR_STOP=1 -qAt "$@"; }
createdb fixture
sql fixture -f tests/fixture.sql
backup(){
 pg_dump -Fc -f "$root/$1.dump" fixture
 createdb "$1"
 pg_restore --exit-on-error -d "$1" "$root/$1.dump"
 for table in "$@"; do
   if [[ "$table" != "$1" ]]; then
     for database in fixture "$1"; do
       sql "$database" -c "copy (select to_jsonb(t) from $table t order by 1) to stdout" >"$root/$database.rows"
     done
     cmp "$root/fixture.rows" "$root/$1.rows"
   fi
 done
}
backup before_v8 inventory household_members stock_history stock_targets
sql fixture -f db/v8.sql -f db/pending.sql
a=11111111-1111-1111-1111-111111111111
b=22222222-2222-2222-2222-222222222222
sql fixture -c "insert into household_members values('$b')"
submit(){
 sql fixture -c "begin; set role authenticated; set app.uid='$1';
 select prep_submit(auth.uid(),'$1','[{\"id\":1,\"revision\":0,\"q\":2}]');
 select pg_sleep(0.4); commit;"
}
submit "$a" >"$root/a" &
first=$!
submit "$a" >"$root/retry" &
retry=$!
wait "$first"
wait "$retry"
grep -q applied "$root/a"
grep -q applied "$root/retry"
[[ $(sql fixture -c 'select count(*) from prep_events') == 1 ]]
# Two distinct members submit against the same revision.
compete(){
 sql fixture -c "begin; set role authenticated; set app.uid='$1';
 select prep_submit(auth.uid(),gen_random_uuid(),'[{\"id\":2,\"revision\":0,\"q\":3}]');
 select pg_sleep(0.4); commit;" >"$root/$1" 2>&1
}
compete "$a" &
first=$!
compete "$b" &
second=$!
failures=0
wait "$first" || failures=$((failures+1))
wait "$second" || failures=$((failures+1))
[[ $failures == 1 ]]
grep -q 'Stock changed' "$root/$a" "$root/$b"
[[ $(sql fixture -c 'select count(*) from prep_events where actor is not null and happened is not null') == 2 ]]
backup after_v8 inventory household_members stock_history stock_targets prep_events prep_plan prep_receipts
sql after_v8 -f db/pending-rollback.sql -f db/rollback.sql
[[ $(sql after_v8 -c "set role authenticated;set app.uid='$a';select sum(q) from inventory") == 5 ]]
echo "Both restores, duplicate submit, competing members and V7 read after rollback passed"
