-- Run after v8.sql. Retained receipts also fence delayed requests after cancel.
begin;
set local lock_timeout='4s';
create table public.prep_receipts (
 actor uuid not null, operation_id uuid not null,
 changes jsonb not null, cancelled boolean not null,
 recorded_at timestamptz not null default now(),
 primary key(actor,operation_id),
 check (jsonb_typeof(changes)='array' and jsonb_array_length(changes) between 1 and 500)
);
alter table public.prep_receipts enable row level security;
revoke all on public.prep_receipts from public,anon,authenticated;
grant select,insert(actor,operation_id,changes,cancelled) on public.prep_receipts to authenticated;
create policy own_receipts on public.prep_receipts to authenticated
 using(actor=auth.uid() and exists(select from public.household_members where user_id=auth.uid()));

-- Always apply on insert, even through direct table access. Duplicate inserts
-- never fire this row trigger. Failed stock writes roll back the receipt too.
create function public.prep_receipt_insert() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if not new.cancelled then perform public.prep_apply(new.changes); end if;
 return null;
end $$;
create trigger prep_receipt_apply after insert on public.prep_receipts
 for each row execute function public.prep_receipt_insert();

create function public.prep_submit(p_actor uuid,p_operation uuid,changes jsonb,p_cancel boolean default false)
 returns text language plpgsql security invoker set search_path='' as $$
declare receipt public.prep_receipts;
begin
 if p_actor is distinct from auth.uid() or not exists
 (select from public.household_members where user_id=auth.uid())
 then raise exception 'Membership required'; end if;

 insert into public.prep_receipts(actor,operation_id,changes,cancelled)
 values(p_actor,p_operation,changes,p_cancel)
 on conflict (actor,operation_id) do nothing;
 select * into strict receipt from public.prep_receipts
 where actor=p_actor and operation_id=p_operation;
 if receipt.changes is distinct from changes then
 raise exception 'Operation ID reused with different changes'; end if;
 return case when receipt.cancelled then 'cancelled' else 'applied' end;
end $$;
revoke execute on function public.prep_submit(uuid,uuid,jsonb,boolean) from public,anon;
grant execute on function public.prep_submit(uuid,uuid,jsonb,boolean) to authenticated;
commit;
