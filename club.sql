begin;
create schema cm_private;
revoke all on schema cm_private from public, anon, authenticated;
grant usage on schema cm_private to authenticated;
create table cm_private.owners (github_id text primary key);
alter table cm_private.owners enable row level security;
revoke all on cm_private.owners from public, anon, authenticated;
create function cm_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i join cm_private.owners o on o.github_id=i.provider_id
    where i.user_id=auth.uid() and i.provider='github'
  )
$$;
revoke all on function cm_private.is_owner() from public, anon, authenticated;
grant execute on function cm_private.is_owner() to authenticated;
create table public.club_book (
  id int primary key check (id=1),
  rev int not null default 0 check (rev>=0),
  data jsonb not null check ((data->>'version'='1' and jsonb_typeof(data->'members')='array'
    and jsonb_typeof(data->'events')='array' and jsonb_typeof(data->'plans')='array'
    and jsonb_typeof(data->'rules')='object') is true)
);
alter table public.club_book enable row level security;
revoke all on public.club_book from public, anon, authenticated;
grant select, update(data,rev) on public.club_book to authenticated;
create policy owner_read on public.club_book for select to authenticated using ((select cm_private.is_owner()));
create policy owner_write on public.club_book for update to authenticated
  using ((select cm_private.is_owner())) with check ((select cm_private.is_owner()));
insert into public.club_book(id,data) values (1,'{"version":1,"members":[],"events":[],"plans":[],"rules":{"attendance":10,"win":1,"min":1}}');
commit;
