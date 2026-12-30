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
create table if not exists brawl_private.friendships (
    a text references brawl_private.players, b text references brawl_private.players,
    sender text references brawl_private.players, accepted boolean not null default false,
    primary key(a,b), check(a<b)
);
alter table brawl_private.friendships enable row level security;
create index if not exists friendships_b on brawl_private.friendships(b);
alter table brawl_private.players add column if not exists rank_sr integer;
alter table brawl_private.players add column if not exists rank_games integer not null default 0;
create index if not exists rank_board on brawl_private.players(rank_sr desc nulls last,wins desc,label);
create or replace function public.brawl(action text,payload jsonb,token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    who text := payload->>'name';
    target text := payload->>'other';
    op text := payload->>'operation';
    changed boolean := false;
    entry jsonb;
    totals jsonb := '{}'::jsonb;
    progress jsonb;
begin
    if not exists (select 1 from brawl_private.config where digest=sha256(convert_to(token,'UTF8'))) then
        raise insufficient_privilege;
    end if;
    if action='create' then
        insert into brawl_private.players(name,label,salt,digest)
        values(who,payload->>'label',payload->>'salt',payload->>'digest') on conflict do nothing;
        return to_jsonb(found);
    elsif action='lookup' then
        return (select jsonb_build_array(label,salt,digest,rank_sr) from brawl_private.players where name=who);
    elsif action='contacts' then
        if target<>who and target<>'' then
            if op='request' then
                insert into brawl_private.friendships(a,b,sender)
                    select least(who,target),greatest(who,target),who from brawl_private.players
                    where name=target and (select count(*) from brawl_private.friendships
                        where sender=who and not accepted)<100 on conflict do nothing;
                changed := found;
            elsif op='accept' then
                update brawl_private.friendships set accepted=true where a=least(who,target)
                    and b=greatest(who,target) and sender=target and not accepted;
                changed := found;
            elsif op='remove' then
                delete from brawl_private.friendships where a=least(who,target) and b=greatest(who,target);
                changed := found;
            end if;
        end if;
        return jsonb_build_object('changed',changed,'links',coalesce((
            select jsonb_agg(jsonb_build_array(p.label,case when f.accepted then 'friend'
                when f.sender=who then 'sent' else 'received' end) order by p.label)
            from brawl_private.friendships f join brawl_private.players p on
                p.name=case when f.a=who then f.b else f.a end where who in (f.a,f.b)),'[]'),
            'found',coalesce((select jsonb_agg(label) from (
                select label from brawl_private.players where op='search' and target<>'' and name<>who
                  and strpos(name,target)>0 order by name=target desc,name limit 10) matches),'[]'));
    elsif action='record' then
        for entry in select value from jsonb_array_elements(payload->'scores') order by value->>0 loop
            update brawl_private.players set games=games+1,wins=wins+(entry->>1)::integer,
                rank_games=rank_games+1,
                rank_sr=case when rank_sr is null then (payload->>'placement')::integer
                    else greatest(0,rank_sr+case when rank_games<(payload->>'opening')::integer
                        then (entry->>3)::integer else (entry->>2)::integer end) end
                where name=entry->>0 returning jsonb_build_array(rank_sr,rank_games,games,wins) into strict progress;
            totals := totals || jsonb_build_object(entry->>0,progress);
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
            select name,label,rank_sr,wins,jsonb_build_array(label,games,wins,
                coalesce((select sum(n) from brawl_private.duels where killer=p.name),0),
                coalesce((select sum(n) from brawl_private.duels where victim=p.name),0),rank_sr) as data
            from brawl_private.players p
            where name=who or name in (select name from brawl_private.players order by rank_sr desc nulls last,wins desc,label limit 100)
        ), rivals as (
            select jsonb_build_array(p.label,coalesce(m.games,0),coalesce(m.wins,0),coalesce(a.n,0),coalesce(b.n,0)) as data
            from brawl_private.players p
            left join brawl_private.meetings m on m.player=who and m.other=p.name
            left join brawl_private.duels a on a.killer=who and a.victim=p.name
            left join brawl_private.duels b on b.victim=who and b.killer=p.name
            where m.games is not null or a.n is not null or b.n is not null order by m.games desc nulls last,p.label limit 100
        )
        select jsonb_build_object('t','stats',
          'rows',coalesce((select jsonb_agg(data) from (select data from board order by rank_sr desc nulls last,wins desc,label limit 100) top_players),'[]'),
          'personal',coalesce((select jsonb_agg(data) from board where name=who),'[]'),
          'rivals',coalesce((select jsonb_agg(data) from rivals),'[]')));
    end if;
    raise exception 'Unknown operation';
end;
$$;
revoke all on function public.brawl(text,jsonb,text) from public,authenticated;
grant execute on function public.brawl(text,jsonb,text) to anon;
commit;
