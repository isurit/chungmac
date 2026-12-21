begin;
create schema cm;
revoke all on schema cm from public, anon, authenticated;
create table cm.staff (
  uid uuid primary key references auth.users on delete cascade,
  role text not null check(role in ('admin','operator'))
);
create table cm.members (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 1 and 40),
  division int not null check(division between 1 and 11),
  active boolean not null default true,
  rev int not null default 0
);
create unique index member_name on cm.members(lower(name));
create table public.cm_rounds (
  day date primary key check(extract(dow from day)=6 and extract(day from day) between 22 and 28),
  target int not null check(target in (2,3)),
  players jsonb not null default '[]',
  scores jsonb not null default '{}',
  locked boolean not null default false,
  rev int not null default 0
);
create table cm.archive(day date, rev int, snapshot jsonb, primary key(day,rev));
alter table public.cm_rounds enable row level security;
revoke all on public.cm_rounds from public,anon,authenticated;
grant select on public.cm_rounds to anon,authenticated;
create policy read_rounds on public.cm_rounds for select to anon,authenticated using(true);
alter publication supabase_realtime add table public.cm_rounds;

create function public.cm_manage(op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  staff_role text;
  r public.cm_rounds;
  roster jsonb;
  n integer;
  a int; b int; x int; y int; k text;
begin
  select role into staff_role from cm.staff where uid=auth.uid();
  if staff_role is null then raise exception 'staff only'; end if;
  if op='list' then
    return jsonb_build_object('role',staff_role,'members',
      coalesce((select jsonb_agg(m order by name) from cm.members m),'[]'));
  end if;
  if op in ('create','confirm','reopen') and staff_role <> 'admin' then
    raise exception 'admin only';
  end if;
  if op='member' then
    if args->>'id' is null then
      insert into cm.members(name,division) values(btrim(args->>'name'),(args->>'division')::int);
    else
      update cm.members set name=btrim(args->>'name'),division=(args->>'division')::int,
        active=(args->>'active')::boolean,rev=rev+1
        where id=(args->>'id')::uuid and rev=(args->>'rev')::int;
      if not found then raise exception 'conflict'; end if;
    end if;
  elsif op='create' then
    insert into public.cm_rounds(day,target) values((args->>'day')::date,(args->>'target')::int);
  else
    select * into strict r from public.cm_rounds where day=(args->>'day')::date for update;
    if r.rev is distinct from (args->>'rev')::int then raise exception 'conflict'; end if;
    n:=jsonb_array_length(r.players);
    if r.locked then
      if op is distinct from 'reopen' then raise exception 'locked'; end if;
      r.locked:=false;
    elsif op='roster' then
      if r.scores <> '{}' then raise exception 'started'; end if;
      select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'division',m.division) order by p.pos),
        count(distinct m.id) into roster,n
        from jsonb_array_elements_text(args->'ids') with ordinality p(id,pos)
        join cm.members m on m.id=p.id::uuid and m.active;
      if n<2 or n<>jsonb_array_length(args->'ids') then raise exception 'invalid roster'; end if;
      r.players:=roster;
    elsif op='score' then
      a:=(args->>'a')::int; b:=(args->>'b')::int;
      x:=(args->>'x')::int; y:=(args->>'y')::int;
      if (a>=0 and b>=0 and a<n and b<n and a<>b) is not true then raise exception 'invalid pair'; end if;
      k:=least(a,b)||'-'||greatest(a,b);
      if args->>'clear'='true' then
        r.scores:=r.scores-k;
      elsif (least(x,y)>=0 and greatest(x,y)=r.target and x<>y) is true then
        r.scores:=r.scores||jsonb_build_object(k,case when a<b then jsonb_build_array(x,y) else jsonb_build_array(y,x) end);
      else raise exception 'invalid score';
      end if;
    elsif op='confirm' then
      if n<2 or (select count(*) from jsonb_object_keys(r.scores))<>n*(n-1)/2 then
        raise exception 'incomplete';
      end if;
      r.locked:=true;
    else raise exception 'invalid operation';
    end if;
    r.rev:=r.rev+1;
    update public.cm_rounds set players=r.players,scores=r.scores,locked=r.locked,rev=r.rev where day=r.day;
    if r.locked then insert into cm.archive values(r.day,r.rev,to_jsonb(r)); end if;
  end if;
  return 'true'::jsonb;
end $$;
revoke all on function public.cm_manage(text,jsonb) from public,anon,authenticated;
grant execute on function public.cm_manage(text,jsonb) to authenticated;
commit;
