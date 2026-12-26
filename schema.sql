create table wallets(id uuid primary key default gen_random_uuid(),name text not null,owner uuid not null);
create table members(wallet_id uuid references wallets on delete cascade,user_id uuid references auth.users,name text not null,primary key(wallet_id,user_id));
create table invites(code text primary key,wallet_id uuid not null references wallets on delete cascade,expires timestamptz default now()+interval '2 days');
create table categories(id uuid primary key default gen_random_uuid(),wallet_id uuid not null references wallets on delete cascade,name text not null,icon text not null,unique(wallet_id,name));
create table transactions(id uuid primary key,wallet_id uuid not null references wallets on delete cascade,user_id uuid not null,type text not null check(type in('income','expense')),amount numeric(12,2) not null check(amount>0),category text not null,description text not null default '',note text not null default '',date timestamptz not null,created_at timestamptz default now(),deleted boolean not null default false);
create table audit(id bigint generated always as identity primary key,wallet_id uuid not null,user_id uuid not null,action text not null,old jsonb,new jsonb,at timestamptz default now());

create function is_member(w uuid) returns boolean language sql security definer set search_path=public as
$$select exists(select 1 from members where wallet_id=w and user_id=auth.uid())$$;

-- Clients may only read; every write goes through the functions below.
do $$declare t text;begin foreach t in array array['wallets','members','invites','categories','transactions','audit'] loop
execute format('alter table %I enable row level security',t);end loop;end$$;
create policy r on wallets for select using(is_member(id));
create policy r on members for select using(is_member(wallet_id));
create policy r on categories for select using(is_member(wallet_id));
create policy r on transactions for select using(is_member(wallet_id));
create policy r on audit for select using(is_member(wallet_id));

create function create_wallet(wname text,uname text) returns void language plpgsql security definer set search_path=public as $$
declare w uuid;begin
insert into wallets(name,owner) values(wname,auth.uid()) returning id into w;
insert into members values(w,auth.uid(),uname);end$$;

create function make_invite(w uuid) returns text language plpgsql security definer set search_path=public as $$
declare c text:=replace(gen_random_uuid()::text,'-','');begin
if not exists(select 1 from wallets where id=w and owner=auth.uid()) then raise 'Only the owner can invite';end if;
insert into invites(code,wallet_id) values(c,w);return c;end$$;

create function join_wallet(c text,uname text) returns void language plpgsql security definer set search_path=public as $$
declare w uuid;begin
if auth.uid() is null then raise 'Log in first';end if;
delete from invites where code=trim(c) and expires>now() returning wallet_id into w;
if w is null then raise 'Invite code is invalid or expired';end if;
insert into members values(w,auth.uid(),uname) on conflict do nothing;end$$;

create function remove_member(w uuid,u uuid) returns void language plpgsql security definer set search_path=public as $$
begin
if not exists(select 1 from wallets where id=w and owner=auth.uid() and owner<>u) then raise 'Not allowed';end if;
delete from members where wallet_id=w and user_id=u;end$$;

create function add_category(w uuid,n text,i text) returns void language plpgsql security definer set search_path=public as $$
begin
if not coalesce(is_member(w),false) then raise 'Not allowed';end if;
insert into categories(wallet_id,name,icon) values(w,n,i);end$$;

-- Add, edit or delete one entry. The wallet row lock makes simultaneous saves take turns.
create function save_tx(w uuid,tid uuid,ty text,amt numeric,cat text,descr text,nt text,d timestamptz,del boolean default false)
returns void language plpgsql security definer set search_path=public as $$
declare o transactions;n transactions;begin
if not is_member(w) then raise 'Not allowed';end if;
perform 1 from wallets where id=w for update;
select * into o from transactions where id=tid;
if o.id is null then
 insert into transactions(id,wallet_id,user_id,type,amount,category,description,note,date) values(tid,w,auth.uid(),ty,amt,cat,descr,nt,d);
else
 if o.wallet_id<>w or o.deleted then raise 'Entry unavailable';end if;
 if not del and (o.type,o.amount,o.category,o.description,o.note,o.date)=(ty,round(amt,2),cat,descr,nt,d) then return;end if;
 update transactions set type=ty,amount=amt,category=cat,description=descr,note=nt,date=d,deleted=del where id=tid returning * into n;
 insert into audit(wallet_id,user_id,action,old,new) values(w,auth.uid(),case when del then 'deleted' else 'edited' end,to_jsonb(o),to_jsonb(n));
end if;
if (select coalesce(sum(case type when 'income' then amount else -amount end),0) from transactions where wallet_id=w and not deleted)<0
 then raise 'Not enough cash: this would make the balance negative';end if;
end$$;

alter publication supabase_realtime add table transactions,members,categories;
