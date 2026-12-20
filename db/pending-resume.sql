-- After restoring prep_apply and verifying retained receipts.
begin;
grant select,insert(actor,operation_id,changes,cancelled) on public.prep_receipts to authenticated;
grant execute on function public.prep_submit(uuid,uuid,jsonb,boolean) to authenticated;
commit;
