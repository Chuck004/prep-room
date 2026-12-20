-- Single shared household ONLY. Run preflight in RELEASE.md first.
begin;
set local lock_timeout='4s';
do $$
begin
 if exists(select from information_schema.columns where table_schema='public'
 and table_name in ('inventory','stock_targets','household_members','stock_history')
 and column_name in ('household_id','tenant_id','owner_id')) then
 raise exception 'Review tenant boundaries before installing'; end if;
 if not exists(select from information_schema.columns where table_schema='public'
 and table_name='inventory' and column_name='date' and data_type in ('text','character varying'))
 then raise exception 'Expected V7 text dates'; end if;
 if not exists(select from information_schema.columns where table_schema='public'
 and table_name='inventory' and column_name='q' and data_type='numeric' and numeric_scale is null)
 then raise exception 'Review quantity precision. V8 expects unconstrained numeric.'; end if;
 if exists(select from pg_class where oid in ('public.inventory'::regclass,
 'public.stock_targets'::regclass,'public.stock_history'::regclass,
 'public.household_members'::regclass) and not relrowsecurity)
 then raise exception 'Enable and review V7 RLS first'; end if;
end $$;

alter table public.inventory add column details jsonb not null default '{}',
 add column revision bigint not null default 0;

create table public.prep_plan (
 singleton boolean primary key default true check(singleton),
 settings jsonb not null default '{}', revision bigint not null default 0
);
insert into public.prep_plan default values;
create table public.prep_events (
 id bigint generated always as identity primary key, happened timestamptz default now(),
 actor uuid, source text, operation text, previous jsonb, current_row jsonb
);
alter table public.prep_plan enable row level security;
alter table public.prep_events enable row level security;
revoke all on public.prep_plan,public.prep_events from public, anon,authenticated;
grant select on public.prep_plan,public.prep_events to authenticated;
grant update(settings) on public.prep_plan to authenticated;
create policy member_plan on public.prep_plan for all to authenticated
 using(exists(select from public.household_members where user_id=auth.uid()));
create policy member_log on public.prep_events for select to authenticated
 using(exists(select from public.household_members where user_id=auth.uid()));

do $$
declare t text;
begin
 foreach t in array array['inventory','stock_targets','stock_history'] loop
 execute format('create policy prep_boundary on public.%I as restrictive for all to public
 using(exists(select from public.household_members where user_id=auth.uid()))',t);
 end loop;
end $$;

create function public.prep_version() returns trigger language plpgsql set search_path='' as $$
begin
 new.revision:=case when tg_op='INSERT' then 0 else old.revision+1 end;
 return new;
end $$;
create trigger prep_revision before insert or update on public.inventory
 for each row execute function public.prep_version();
create trigger prep_revision before update on public.prep_plan
 for each row execute function public.prep_version();

create function public.prep_log() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.prep_events(actor,source,operation,previous,current_row)
 values(auth.uid(),tg_table_name,tg_op,to_jsonb(old),to_jsonb(new));
 return null;
end $$;
revoke execute on function public.prep_log() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['inventory','stock_targets','prep_plan'] loop
 execute format('create trigger prep_audit after insert or update or delete on public.%I
 for each row execute function public.prep_log()',t);
 end loop;
end $$;

-- All rows or none. Lock in deterministic order. Preserve V7 permissions.
create function public.prep_apply(changes jsonb) returns void language plpgsql
 security invoker set search_path='' as $$
declare c jsonb; r public.inventory; amount numeric; dest text; affected int;
begin
 if not exists(select from public.household_members where user_id=auth.uid())
 then raise exception 'Membership required'; end if;
 if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) not between 1 and 500
 then raise exception 'Invalid basket'; end if;
 for c in select value from jsonb_array_elements(changes) order by value->>'id' loop
 select * into r from public.inventory where id::text=c->>'id' for update;
 if not found or r.revision is distinct from (c->>'revision')::bigint
 then raise exception 'Stock changed. Refresh and recount.'; end if;
 amount:=(c->>'q')::numeric;
 dest:=c->>'to';
 if amount is null or amount<0 or jsonb_typeof(c->'q')<>'number'
 then raise exception 'Invalid quantity'; end if;
 if dest is not null then
 if dest=r.loc or btrim(dest)='' or amount=0 or r.q is null or amount>r.q
 then raise exception 'Invalid transfer'; end if;
 if amount=r.q then
 update public.inventory set loc=dest where id=r.id;
 else
 update public.inventory set q=r.q-amount where id=r.id;
 if not found then raise exception 'Transfer denied'; end if;
 insert into public.inventory(name,unit,pack,q,loc,date,note,details)
 values(r.name,r.unit,r.pack,amount,dest,r.date,r.note,r.details);
 end if;
 else
 update public.inventory set q=amount where id=r.id;
 end if;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'Write denied'; end if;
 end loop;
end $$;
revoke execute on function public.prep_apply(jsonb) from public,anon;
grant execute on function public.prep_apply(jsonb) to authenticated;
commit;
