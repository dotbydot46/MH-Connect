-- Run once in a dedicated MH Connect project as the database owner.
create schema if not exists mh;
revoke all on schema mh from public, anon, authenticated;
alter default privileges in schema mh revoke all on tables from public, anon, authenticated;
create table if not exists mh.staff (
  email text primary key check (email=lower(email)),
  account uuid unique,
  active boolean not null default true
);
create table if not exists mh.repair (
  ref text primary key,
  digest text unique not null check(length(digest)=64),
  stage text not null constraint repair_stage check(stage in ('received','parts','repairing','ready','collected')),
  revised timestamptz not null default now(),
  expires timestamptz not null default now() + interval '90 days'
);
create table if not exists mh.job (
  ref text primary key,
  replay text unique not null,
  details bytea not null,
  pdf bytea not null,
  created timestamptz not null default now(),
  expires timestamptz not null default now()+interval '23 hours 55 minutes'
);
create table if not exists mh.throttle (
  scope text not null,
  minute timestamptz not null default date_trunc('minute',now()),
  hits int not null default 1,
  primary key (scope,minute)
);
alter table mh.staff enable row level security;
alter table mh.repair enable row level security;
alter table mh.job enable row level security;
alter table mh.throttle enable row level security;
-- Only the service connects to these private tables.
create table if not exists mh.product (
  id uuid primary key default gen_random_uuid(),
  art text not null,
  name text not null,
  detail text not null,
  price integer not null check(price between 1 and 1000000),
  stock integer not null check(stock between 0 and 9999),
  revision int not null default 1
);
create table if not exists mh.rate (
  brand text not null, model text not null, issue text not null, preference text not null,
  price integer not null check(price between 1 and 1000000),
  primary key(brand,model,issue,preference)
);
create table if not exists mh.request (
  ref text primary key, replay text not null unique, details bytea not null,
  kind text not null check(kind in ('collection','valuation','booking')),
  state text not null default 'new' check(state in ('new','reserved','booked')),
  basket jsonb not null default '[]',
  created timestamptz not null default now(),
  expires timestamptz not null default now()+interval '7 days'
);
create table if not exists mh.hold (
  ref text references mh.request on delete cascade,
  product uuid references mh.product,
  qty int not null check(qty between 1 and 20),
  primary key(ref,product)
);
alter table mh.product enable row level security;
alter table mh.rate enable row level security;
alter table mh.request enable row level security;
alter table mh.hold enable row level security;
create index if not exists hold_by_product on mh.hold(product);

-- Bound the active requests to what the desk can actually show.
create or replace function mh.accept_request(ticket text,retry_id text,info bytea,service text,items text)
returns text language plpgsql security invoker set search_path='' as $$
declare existing text;
begin
  perform pg_advisory_xact_lock(84328914);
  delete from mh.request where expires<=now();
  select ref into existing from mh.request where replay=retry_id;
  if found then return existing; end if;
  if (select count(*)>=300 from mh.request) then return null; end if;
  insert into mh.request(ref,replay,details,kind,basket)
    values(ticket,retry_id,info,service,items::jsonb);
  return ticket;
end;
$$;
revoke all on function mh.accept_request(text,text,bytea,text,text) from public,anon,authenticated;

-- Available stock excludes only confirmed holds. Expiry releases units even if cron is late.
create or replace view mh.available with (security_invoker=true) as
  select p.*, p.stock - coalesce((select sum(h.qty) from mh.hold h join mh.request r using(ref)
    where h.product=p.id and r.expires>now()),0)::integer as available
  from mh.product p;

-- Staff approve a hold after checking the shelf. Lock products in a stable order.
create or replace function mh.process(ticket text, action text, expected text, repair_ref text, code_hash text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare item mh.request; line record;
begin
  select * into item from mh.request where ref=ticket and expires>now() and state=expected for update;
  if not found then return false; end if;
  if action='reserve' and item.kind='collection' and item.state='new' then
    perform p.id from mh.product p join jsonb_to_recordset(item.basket) as l(id uuid) on p.id=l.id
      order by p.id for update of p;
    if jsonb_array_length(item.basket)=0 or exists (
      select 1 from jsonb_to_recordset(item.basket) as l(id uuid,qty integer,price integer,name text,detail text)
      left join mh.available a on a.id=l.id
      where a.id is null or a.available<l.qty or a.price<>l.price or a.name<>l.name or a.detail<>l.detail
    ) then return false; end if;
    insert into mh.hold(ref,product,qty) select ticket,id,qty
      from jsonb_to_recordset(item.basket) as l(id uuid,qty integer);
    update mh.request set state='reserved', expires=now()+interval '48 hours' where ref=ticket;
    return true;
  elsif action='book' and item.kind='booking' and item.state='new' then
    update mh.request set state='booked',expires=now()+interval '30 days' where ref=ticket;
    return true;
  elsif action='checkin' and item.kind='booking' then
    insert into mh.repair(ref,digest,stage) values(repair_ref,code_hash,'received');
  elsif action='collect' and item.kind='collection' and item.state='reserved' then
    for line in select product,qty from mh.hold where ref=ticket order by product loop
      update mh.product set stock=stock-line.qty,revision=revision+1 where id=line.product;
    end loop;
  elsif action<>'close' then
    return false;
  end if;
  delete from mh.request where ref=ticket;
  return true;
end;
$$;
revoke all on function mh.process(text,text,text,text,text) from public,anon,authenticated;

-- Serialise quantity edits with reservations and reject stale edits, including old till counts.
create or replace function mh.edit_product(sku uuid, rev integer, label text, description text,
  artwork text, pence integer, units integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare item mh.available;
begin
  perform id from mh.product where id=sku and revision=rev for update;
  if not found then return false; end if;
  select * into item from mh.available where id=sku;
  if item.available<item.stock and (units is null or units<item.stock-item.available
    or label<>item.name or artwork<>item.art or description<>item.detail) then return false; end if;
  if units is null then
    delete from mh.hold h using mh.request r where h.ref=r.ref and h.product=sku and r.expires<=now();
    delete from mh.product where id=sku;
  else
    update mh.product set name=label,detail=description,art=artwork,price=pence,stock=units,revision=revision+1 where id=sku;
  end if;
  return true;
end;
$$;
revoke all on function mh.edit_product(uuid,integer,text,text,text,integer,integer) from public,anon,authenticated;
revoke all on all tables in schema mh from public, anon, authenticated;
create or replace function mh.sweep() returns void language plpgsql security invoker
  set search_path = '' as $$
begin
  delete from mh.job where expires<=now();
  delete from mh.repair where expires<=now();
  delete from mh.request where expires<=now();
  delete from mh.throttle where minute<now()-interval '2 minutes';
end;
$$;
revoke all on function mh.sweep() from public, anon, authenticated;
-- Serialise admission so parallel uploads cannot bypass the active queue size limit.
create or replace function mh.enqueue(ticket text, retry_id text, meta bytea, doc bytea)
returns text language plpgsql security invoker set search_path='' as $$
declare current_ref text;
begin
  perform pg_advisory_xact_lock(84328913);
  delete from mh.job where expires<=now();
  select ref into current_ref from mh.job where replay=retry_id;
  if found then return current_ref; end if;
  if (select count(*)>=60 or coalesce(sum(octet_length(pdf)),0)+octet_length(doc)>80000000 from mh.job)
    then return null; end if;
  insert into mh.job(ref,replay,details,pdf) values(ticket,retry_id,meta,doc);
  return ticket;
end;
$$;
revoke all on function mh.enqueue(text,text,bytea,bytea) from public,anon,authenticated;
