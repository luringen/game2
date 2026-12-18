-- Only the game server holds the random token. Provision its SHA-256 digest
-- separately in brawl_private.config. Nothing here contains credentials.
begin;
create schema if not exists brawl_private;
revoke all on schema brawl_private from public,anon,authenticated;
create table if not exists brawl_private.config (
    singleton boolean primary key default true check(singleton), digest bytea not null
);
create table if not exists brawl_private.players (
    name text primary key, label text not null, salt text not null, digest text not null,
    games integer not null default 0, wins integer not null default 0,
    rating integer not null default 0
);
create table if not exists brawl_private.duels (
    killer text references brawl_private.players, victim text references brawl_private.players,
    n integer not null default 1, primary key(killer,victim)
);
create table if not exists brawl_private.meetings (
    player text references brawl_private.players, other text references brawl_private.players,
    games integer not null default 1, wins integer not null,
    primary key(player,other)
);
alter table brawl_private.meetings enable row level security;
create index if not exists leaderboard on brawl_private.players(rating desc,wins desc,label);
create or replace function public.brawl(action text,payload jsonb,token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    who text := payload->>'name';
    entry jsonb;
    totals jsonb := '{}'::jsonb;
    points integer;
begin
    if not exists (select 1 from brawl_private.config where digest=sha256(convert_to(token,'UTF8'))) then
        raise insufficient_privilege;
    end if;
    if action='create' then
        insert into brawl_private.players(name,label,salt,digest)
        values(who,payload->>'label',payload->>'salt',payload->>'digest') on conflict do nothing;
        return to_jsonb(found);
    elsif action='lookup' then
        return (select jsonb_build_array(label,salt,digest,rating) from brawl_private.players where name=who);
    elsif action='record' then
        for entry in select value from jsonb_array_elements(payload->'scores') order by value->>0 loop
            update brawl_private.players set games=games+1,wins=wins+(entry->>1)::integer,
                rating=rating+(entry->>2)::integer where name=entry->>0 returning rating into strict points;
            totals := totals || jsonb_build_object(entry->>0,points);
        end loop;
        insert into brawl_private.duels as d(killer,victim,n)
        select value->>0,value->>1,count(*)::integer from jsonb_array_elements(payload->'duels')
        group by 1,2 on conflict(killer,victim) do update set n=d.n+excluded.n;
        insert into brawl_private.meetings as m(player,other,wins)
        select value->>0,value->>1,(value->>2)::integer from jsonb_array_elements(payload->'pairs')
        on conflict(player,other) do update set games=m.games+1,wins=m.wins+excluded.wins;
        return totals;
    elsif action='stats' then
        return (with board as (
            select name,label,rating,wins,jsonb_build_array(label,games,wins,
                coalesce((select sum(n) from brawl_private.duels where killer=p.name),0),
                coalesce((select sum(n) from brawl_private.duels where victim=p.name),0),rating) as data
            from brawl_private.players p
            where name=who or name in (select name from brawl_private.players order by rating desc,wins desc,label limit 100)
        ), rivals as (
            select jsonb_build_array(p.label,coalesce(m.games,0),coalesce(m.wins,0),coalesce(a.n,0),coalesce(b.n,0)) as data
            from brawl_private.players p
            left join brawl_private.meetings m on m.player=who and m.other=p.name
            left join brawl_private.duels a on a.killer=who and a.victim=p.name
            left join brawl_private.duels b on b.victim=who and b.killer=p.name
            where m.games is not null or a.n is not null or b.n is not null order by m.games desc nulls last,p.label limit 100
        )
        select jsonb_build_object('t','stats',
          'rows',coalesce((select jsonb_agg(data) from (select data from board order by rating desc,wins desc,label limit 100) top_players),'[]'),
          'personal',coalesce((select jsonb_agg(data) from board where name=who),'[]'),
          'rivals',coalesce((select jsonb_agg(data) from rivals),'[]')));
    end if;
    raise exception 'Unknown operation';
end;
$$;
revoke all on function public.brawl(text,jsonb,text) from public,authenticated;
grant execute on function public.brawl(text,jsonb,text) to anon;
commit;
