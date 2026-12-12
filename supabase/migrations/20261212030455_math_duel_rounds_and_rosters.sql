set local lock_timeout = '3s';

alter table math_duel.games
  add column planned_rounds integer check (planned_rounds between 1 and 59);

create table math_duel.class_rosters (
  group_code text primary key check (group_code ~ '^[0-9]{4}$'),
  names text[] not null check (cardinality(names) between 2 and 60)
);

alter table math_duel.class_rosters enable row level security;
revoke all on table math_duel.class_rosters from public, anon, authenticated;

create function public.md_class_roster(p_setup uuid, p_group text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $roster$
declare
  roster text[];
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception 'Clave docente inválida';
  end if;

  select names into roster from math_duel.class_rosters where group_code = p_group;
  if not found then raise exception 'La lista de ese grupo no está disponible'; end if;
  return to_jsonb(roster);
end
$roster$;

revoke execute on function public.md_class_roster(uuid, text) from public;
grant execute on function public.md_class_roster(uuid, text) to anon, authenticated, service_role;

create function math_duel.round_limit(p_count integer, p_rounds integer)
returns integer
language plpgsql immutable security invoker set search_path = ''
as $rounds$
declare
  max_rounds integer;
begin
  if p_count is null or p_count not between 2 and 60 then
    raise exception 'Escribe entre 2 y 60 participantes';
  end if;
  max_rounds := p_count - case when p_count % 2 = 0 then 1 else 0 end;
  if p_rounds is not null and p_rounds not between 1 and max_rounds then
    raise exception 'Con estos participantes puedes jugar entre 1 y % rondas', max_rounds;
  end if;
  return coalesce(p_rounds, max_rounds);
end
$rounds$;

create function math_duel.create_game(p_title text, p_names text[], p_bank jsonb, p_rounds integer)
returns jsonb
language plpgsql security invoker set search_path = ''
as $game$
declare
  rounds integer := math_duel.round_limit(cardinality(p_names), p_rounds);
  bank jsonb := p_bank;
  game math_duel.games;
begin
  if jsonb_typeof(bank) is distinct from 'array' then
    raise exception 'Falta el banco de ejercicios';
  end if;
  if jsonb_array_length(bank) < rounds then
    raise exception 'El banco debe tener al menos % ejercicios', rounds;
  end if;
  if p_rounds is not null and jsonb_array_length(bank) > rounds then
    select jsonb_agg(q.item order by q.pos) into bank
    from jsonb_array_elements(bank) with ordinality as q(item, pos)
    where q.pos <= rounds;
  end if;

  insert into math_duel.games(title, bank, planned_rounds)
  values (p_title, bank, p_rounds) returning * into game;
  insert into math_duel.players(game, name)
  select game.id, trim(names.name) from unnest(p_names) as names(name);
  return jsonb_build_object('id', game.id, 'admin', game.admin);
end
$game$;

revoke execute on function math_duel.round_limit(integer, integer) from public, anon, authenticated;
revoke execute on function math_duel.create_game(text, text[], jsonb, integer) from public, anon, authenticated;

create or replace function public.md_create(p_title text, p_names text[], p_bank jsonb)
returns jsonb
language sql security definer set search_path = ''
as $game$ select math_duel.create_game(p_title, p_names, p_bank, null) $game$;

create function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb, p_rounds integer
)
returns jsonb
language plpgsql security definer set search_path = ''
as $body$
declare
  request_key bytea;
  result jsonb;
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception 'Clave docente inválida';
  end if;
  if p_request is null then
    raise exception 'Falta el identificador de creación';
  end if;

  request_key := sha256(convert_to(p_setup::text || ':' || p_request::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(encode(request_key, 'hex'), 0));
  select jsonb_build_object('id', id, 'admin', admin) into result
  from math_duel.games where creation_request = request_key;
  if found then return result; end if;

  perform math_duel.round_limit(cardinality(p_names), p_rounds);
  case p_source
    when 'topics' then
      result := math_duel.create_game(p_title, p_names,
        math_duel.build_topic_bank(p_bank, cardinality(p_names)), p_rounds);
    when 'custom' then
      result := math_duel.create_game(p_title, p_names, p_bank, p_rounds);
    when 'algebra' then result := public.md_create_algebra_calculus(p_setup, p_title, p_names);
    when 'curriculum' then result := public.md_create_curriculum(p_setup, p_title, p_names);
    when 'practice' then result := public.md_create_demo(p_setup, p_title, p_names);
    else raise exception 'Banco de ejercicios desconocido';
  end case;

  update math_duel.games set creation_request = request_key, planned_rounds = p_rounds
  where id = (result->>'id')::uuid;
  return result;
end
$body$;

revoke execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb, integer) from public;
grant execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb, integer)
  to anon, authenticated, service_role;

create or replace function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb default null
)
returns jsonb
language sql security invoker set search_path = ''
as $body$
  select public.md_create_tournament(p_setup, p_title, p_names, p_source, p_request, p_bank, null)
$body$;

CREATE OR REPLACE FUNCTION public.md_action(p_game uuid, p_token uuid, p_action text, p_value text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g math_duel.games; p math_duel.players; is_admin boolean; ids uuid[]; n int; play_rounds int; r int; i int; q jsonb; t timestamptz; ok boolean; rival uuid; pts numeric; result jsonb; begin
select * into g from math_duel.games where id=p_game for update;
if not found then raise exception 'Torneo inexistente'; end if;
is_admin:=g.admin=p_token;
select * into p from math_duel.players where game=p_game and token=p_token;
if not coalesce(is_admin,false) and p.id is null then raise exception 'Acceso inválido'; end if;
if p.id is not null then update math_duel.players set seen=clock_timestamp() where id=p.id; end if;
if p_action='absent' and is_admin and g.phase='lobby' then update math_duel.players set absent=not absent where game=p_game and id=p_value::uuid;
elsif p_action='schedule' and is_admin and g.phase='lobby' then
select array_agg(id order by random()) into ids from math_duel.players where game=p_game and not absent;
n:=cardinality(ids); if n is null or n<2 then raise exception 'Mínimo dos presentes'; end if;
if n%2=1 then ids:=array_append(ids,null::uuid); n:=n+1; end if;
play_rounds := least(n-1, coalesce(g.planned_rounds, n-1));
for r in 1..play_rounds loop
for i in 1..n/2 loop
insert into math_duel.matches values(p_game,r,coalesce(ids[i],ids[n+1-i]),case when ids[i] is null then null else ids[n+1-i] end);
end loop;
ids:=array[ids[1],ids[n]]||ids[2:n-1];
end loop;
update math_duel.games set phase='ready',round=1,rounds=play_rounds where id=p_game;
elsif p_action='ready' and p.id is not null and not p.absent and g.phase='ready' then update math_duel.players set ready=g.round where id=p.id;
elsif p_action='start' and is_admin and g.phase='ready' then
if exists(select 1 from math_duel.players where game=p_game and not absent and (ready<>g.round or seen is null or seen<clock_timestamp()-interval '25 seconds')) then raise exception 'Faltan estudiantes preparados y conectados'; end if;
q:=g.bank->(g.round-1); t:=clock_timestamp()+interval '3 seconds';
update math_duel.games set phase='running',starts=t,ends=t+make_interval(secs=>(q->>'seconds')::int) where id=p_game;
elsif p_action='answer' and p.id is not null and not p.absent and g.phase='running' then
t:=clock_timestamp(); if t<g.starts or t>g.ends then raise exception 'Fuera de tiempo'; end if;
q:=g.bank->(g.round-1); ok:=trim(p_value)=q->>'answer';
if q->>'type'='integer' then if trim(p_value) !~ '^[+-]?[0-9]{1,12}$' then raise exception 'Escribe un entero'; end if; ok:=trim(p_value)::bigint=(q->>'answer')::bigint; end if;
select case when a=p.id then b else a end into rival from math_duel.matches where game=p_game and round=g.round and (a=p.id or b=p.id);
pts:=case when not ok then 0 when exists(select 1 from math_duel.answers where game=p_game and round=g.round and player=rival and correct) then 0.5 else 1 end;
insert into math_duel.answers values(p_game,g.round,p.id,p_value,ok,t,pts);
elsif p_action='next' and is_admin and g.phase='results' then
update math_duel.games set phase=case when round=rounds then 'finished' else 'ready' end,round=case when round=rounds then round else round+1 end,starts=null,ends=null where id=p_game;
elsif p_action not in ('state','ready','start','answer','next','schedule','absent') then raise exception 'Acción desconocida';
end if;
select * into g from math_duel.games where id=p_game;
if g.phase='running' and (clock_timestamp()>=g.ends or (select count(*) from math_duel.answers where game=p_game and round=g.round)=(select count(*) from math_duel.players where game=p_game and not absent)) then update math_duel.games set phase='results' where id=p_game returning * into g; end if;
q:=g.bank->(g.round-1);
return jsonb_build_object('title',g.title,'phase',g.phase,'round',g.round,'rounds',g.rounds,'planned_rounds',case when is_admin then g.planned_rounds end,'starts',g.starts,'ends',g.ends,'now',clock_timestamp(),'me',p.id,'admin',is_admin,'question',case when (g.phase='running' and clock_timestamp()>=g.starts) or g.phase='results' then q-'answer' else null end,'solution',case when g.phase='results' then q->>'answer' end,
'players',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'absent',s.absent,'online',coalesce(s.seen>clock_timestamp()-interval '25 seconds',false),'ready',s.ready=g.round,'token',case when is_admin then s.token end,'points',coalesce((select sum(points) from math_duel.answers where game=p_game and player=s.id),0),'answered',exists(select 1 from math_duel.answers where game=p_game and round=g.round and player=s.id),'round_points',case when g.phase='results' or is_admin then (select points from math_duel.answers where game=p_game and round=g.round and player=s.id) end) order by s.name),'[]') from math_duel.players s where s.game=p_game),
'matches',(select coalesce(jsonb_agg(jsonb_build_object('a',a,'b',b)),'[]') from math_duel.matches where game=p_game and round=g.round));
end $function$;
