-- Retire offline clients and resolve queues first. Preserve deduplication history.
begin;
revoke insert(actor,operation_id,changes,cancelled),select on public.prep_receipts from authenticated;
revoke execute on function public.prep_submit(uuid,uuid,jsonb,boolean) from authenticated;
commit;
