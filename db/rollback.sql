-- After reverting the client. Keep metadata, audit, revisions and member safeguards.
begin;
drop function if exists public.prep_apply(jsonb);
commit;
