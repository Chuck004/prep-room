# Prep Room V8 acceptance candidate

Keep this PR unmerged until separate approval for the database change and Pages release. The checkout still points to the V7 Supabase project. **Use an isolated staging project and replace the client URL and publishable key locally before signing in for acceptance.** Never use an administrative key in Pages.

## Changes

- Expandable products group by normalized name and unit, with location filters, batch notes, photos, pack actions, favourites, manual or camera barcode matching, restocking, opened and homemade dates, maintenance and date types. Counts use individual units. Pack size controls the step. Different units stay separate.
- Earliest dated stock comes first across locations. Opened stock breaks ties. Actual removals can override after a warning. Review adjustments and physical counts together. Confirmation checks every revision in one transaction. Transfers preserve metadata. Zero means archived and restockable. Unknown remains active.
- Dashboard buttons display the records used to compute each count. Expired means before today in local time. Expiring soon includes today through the configured horizon. Month dates end on the last calendar day. Legacy dates retain unspecified type. Low stock includes sold-out products and uses reserve goals where set, otherwise the configured unit threshold.
- Shared profiles, household horizon, daily needs, shopping, dated meals, recipe suggestions, equipment and runtime. Stock planner retains independent per-product targets. Reserve calculations exclude Kitchen, Bathroom, Other, unknown counts and past or invalid dates. Coverage uses entered per-unit values and daily requirements. Water 2L retains its two-litre fallback. Protein is a recorded total. No automatic dietary advice. Power assumes 85% usable capacity. The separate solar calculator assumes 75% yield.
- Activity includes a new append-only client-readable event log alongside V7 history. Export includes rows, targets, plan, local photos and water notes. The opt-in offline snapshot is readable on the device, marked with its save time and never replayed. Reconnect reloads server state. Refresh the snapshot manually. The calculation module has no network dependencies and can support a future local interface. No AI service receives data.

## Audit and migration

V7 at dbf6764 contains static assets only. No database DDL, grants, policies or CI deployment workflows were present. The client reads inventory, household_members, stock_history and stock_targets, uses member_names and move_stock, and compares old field values on update. V8 replaces the transfer call with prep_apply. No live schema, Pages settings or production data was accessed for this audit.

1. Save a provider backup and restore it into isolated staging. Preserve V7 exports and device data separately. Record counts, IDs, quantities including nulls, locations, targets and history before migration. Review the following in staging.

   ```sql
   select table_name,column_name,data_type,numeric_scale,is_nullable,column_default
   from information_schema.columns where table_schema='public' order by 1,ordinal_position;
   select * from pg_policies where schemaname='public';
   select * from information_schema.role_table_grants where table_schema='public';
   select tgrelid::regclass,pg_get_triggerdef(oid) from pg_trigger where not tgisinternal;
   select proname,prosecdef,proacl,pg_get_functiondef(oid) from pg_proc
   where pronamespace='public'::regnamespace and proname in ('member_names','move_stock');
   select loc,unit,count(*),count(q),sum(q) from public.inventory group by loc,unit;
   ```

2. Verify a **single shared household with equal member rights**. Stop for tenant separation, read-only members, self-enrolment, anonymous access, unauthorised security-definer RPCs or writable history. Check all four V7 tables enforce RLS. Members must be able to read their own membership. Verify inventory has generated unique IDs, text date, unconstrained numeric q, loc, name, pack, unit, note, and no additional required transfer fields. Review existing triggers for compatibility with new columns and zero counts. Confirm stock_targets upserts by (name,unit) and accepts all five horizons. Resolve discrepancies in a reviewed migration before proceeding.
3. Run db/v8.sql once as the staging owner. Its transaction adds revision and details, version triggers, restrictive membership policies, prep_plan, prep_events and prep_apply. It never backfills or deletes V7 records. Confirm counts and aggregates match. Reload PostgREST schema if needed. Serve the staging checkout over localhost or HTTPS and sign in with test accounts.
4. Test two members editing the same batch, simultaneous transfers, a stale multi-row basket, count to zero and restock, direct API rejection for a nonmember and anonymous callers, history attribution, target changes, month boundaries, household edits, camera denial, snapshot search, print and reconnect. Compare every dashboard figure with its drill-down. Verify V7 can still read the migrated schema. Check keyboard, screen reader and real phone behaviour.
5. Only after approval, back up production again, pause writes, apply the reviewed database change before Pages, verify totals and permissions and then release the reviewed assets together. Close old tabs and reopen to update the service worker. Bump the shell cache name with every subsequent asset change.

## Automated checks

Node 24, npm ci, npm test and npm run test:mobile. Set CHROMIUM to the installed Chromium executable if different from /usr/bin/chromium.

- Passed four model tests covering FEFO, calendar boundaries, adjustments, count, archive, restocking and dashboard arithmetic.
- Passed a PGlite PostgreSQL integration test for migration, competing stale revisions, atomic failure, quantities, split transfer, audit, nonmember denial and rollback. PGlite serializes calls on one connection. Real concurrent sessions and existing Supabase triggers remain staging checks.
- Passed intercepted Chromium at 375 × 812 with synthetic stock, expiry drill-down, basket payload, readiness, recipe, emergency, family and power dialogs, household form and restock recognition. This uses a mock client and disables service workers.

## Limitations and recovery

Camera detection depends on browser support. Barcodes match household entries only. Recipe matches use ingredient names, do not deduct stock and cannot validate allergies or food safety. Check opened shelf life and use-by labels. Alerts are in-app. The profile and event log are shared with all members. Existing device notes and photos remain local. Device exports and snapshots are unencrypted. Only use trusted devices. Sign out clears the offline copy. Local photos and notes require separate removal. The shell uses the existing online Supabase CDN for authentication. Offline cold starts rely on the cached HTML snapshot viewer. No offline writes. Baskets are in memory, limited to 500 batches, and lost on reload. Check history after uncertain network outcomes before retrying. Simultaneous new restocks can create separate batches. V7 target edits remain last-writer-wins.

For rollback, pause writes and keep a post-change backup. Restore the V7 static files from dbf6764 through an approved Pages release, close tabs and verify the V7 service worker takes control. Run db/rollback.sql only after V8 clients are retired. It removes the new RPC and retains data, audit triggers, revision tracking and restrictive policies. Do not drop columns or restore an older database over current writes. V7 cannot display V8 metadata and its transfer RPC may omit metadata, so suspend transfers until verified. If data recovery is required, restore the provider backup to a separate project, compare IDs and revisions to the event log and reconcile reviewed differences transactionally. Verify quantities, memberships and historical totals before reopening. Client JSON supports comparison and manual re-entry, not full database recovery. Restore local photos and water notes from the export only to the intended browser profile under the original V7 storage keys.
