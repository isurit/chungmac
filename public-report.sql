begin;
create or replace view public.club_report with (security_barrier=true) as
select 1 as version,
  jsonb_build_object('attendance',data#>'{rules,attendance}','win',data#>'{rules,win}','min',data#>'{rules,min}') as rules,
  (select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('balance',case when not coalesce(m.guest,false) then
    (select coalesce(sum(r.award),0) from jsonb_to_recordset(data->'events') e(day text,entries jsonb)
      cross join lateral jsonb_to_recordset(e.entries) r(id text,award bigint)
      where r.id=m.id and e.day<=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD'))
    + (select coalesce(sum(case when p.kind='purchase' then -p.amount else p.amount end),0)
      from jsonb_to_recordset(data->'pointLog') p(member text,amount bigint,kind text)
      where p.member=m.id) end)), '[]')
    from jsonb_to_recordset(data->'members') m(id text,name text,division int,active boolean,guest boolean)) as members,
  (select coalesce(jsonb_agg(p),'[]') from jsonb_to_recordset(data->'plans') p(day text,title text,"time" text)) as plans,
  (select coalesce(jsonb_agg(jsonb_build_object(
    'day',e.day,'target',coalesce(e.target,2),'attendance',e.attendance,'win',e.win,
    'entries',(select jsonb_agg(r) from jsonb_to_recordset(e.entries) r(id text,w int,l int,award int)),
    'matches',(select coalesce(jsonb_agg(g),'[]') from jsonb_to_recordset(e.matches) g(winner text,loser text,"loserSets" int))
  )),'[]') from jsonb_to_recordset(data->'events') e(day text,target int,attendance int,win int,entries jsonb,matches jsonb)
    where e.day<=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')) as events
from public.club_book where id=1;
revoke all on public.club_report from public,anon,authenticated;
grant select on public.club_report to anon,authenticated;
commit;
