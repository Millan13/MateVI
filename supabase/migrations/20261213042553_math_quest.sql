-- Math Quest: rally por equipos con estaciones físicas, rutas dinámicas y bóveda final.
-- Esquema aditivo e independiente de math_duel. Solo reutiliza la clave docente de math_duel.setup_secret.
-- Las respuestas, pistas, destinos y códigos viven en math_quest.sessions.config, sin permisos para anon.

set local lock_timeout = '3s';

create schema math_quest;
revoke all on schema math_quest from public, anon, authenticated;

create table math_quest.sessions (
  id uuid primary key default gen_random_uuid(),
  admin uuid not null default gen_random_uuid(),
  room_code uuid not null default gen_random_uuid(),
  projector uuid not null default gen_random_uuid(),
  title text not null,
  phase text not null default 'lobby'
    check (phase in ('lobby', 'active', 'paused', 'recall', 'finished')),
  paused_from text,
  config jsonb not null,
  notice text,
  notice_at timestamptz,
  show_ranking boolean not null default false,
  create_request uuid unique,
  created_at timestamptz not null default clock_timestamp(),
  started_at timestamptz,
  finished_at timestamptz
);

create table math_quest.teams (
  id uuid primary key default gen_random_uuid(),
  session uuid not null references math_quest.sessions (id) on delete cascade,
  idx integer not null,
  name text not null,
  symbol text not null,
  color text not null,
  members text[] not null default '{}',
  token uuid not null default gen_random_uuid(),
  claimed boolean not null default false,
  join_request uuid,
  seen timestamptz,
  stage text not null default 'lobby'
    check (stage in ('lobby', 'navigation', 'travelling', 'station', 'returning', 'final', 'finished')),
  target text,
  stage_at timestamptz,
  visited text[] not null default '{}',
  place_revealed boolean not null default false,
  unique (session, idx)
);

create table math_quest.challenges (
  team uuid not null references math_quest.teams (id) on delete cascade,
  session uuid not null references math_quest.sessions (id) on delete cascade,
  kind text not null check (kind in ('navigation', 'station', 'final')),
  station text not null,
  variant integer not null,
  status text not null default 'open'
    check (status in ('open', 'solved', 'exhausted', 'skipped', 'not_reached')),
  hints integer not null default 0,
  attempts integer not null default 0,
  factor numeric not null default 0,
  opened_at timestamptz not null default clock_timestamp(),
  closed_at timestamptz,
  primary key (team, kind, station)
);

create table math_quest.attempts (
  id bigint generated always as identity primary key,
  session uuid not null references math_quest.sessions (id) on delete cascade,
  team uuid not null references math_quest.teams (id) on delete cascade,
  kind text not null check (kind in ('navigation', 'station', 'final', 'arrival')),
  station text not null,
  value text not null,
  correct boolean not null,
  request uuid,
  created_at timestamptz not null default clock_timestamp(),
  unique (team, request)
);

create table math_quest.events (
  id bigint generated always as identity primary key,
  session uuid not null references math_quest.sessions (id) on delete cascade,
  team uuid references math_quest.teams (id) on delete cascade,
  type text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);

create index teams_session_idx on math_quest.teams (session);
create index challenges_session_idx on math_quest.challenges (session);
create index attempts_team_idx on math_quest.attempts (team, created_at);
create index attempts_session_idx on math_quest.attempts (session);
create index events_session_idx on math_quest.events (session, id);

alter table math_quest.sessions enable row level security;
alter table math_quest.teams enable row level security;
alter table math_quest.challenges enable row level security;
alter table math_quest.attempts enable row level security;
alter table math_quest.events enable row level security;
revoke all on all tables in schema math_quest from public, anon, authenticated;

-- Normalización y validación ------------------------------------------------

create function math_quest.norm_code(p text) returns text
language sql immutable set search_path = ''
as $$ select upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')) $$;

create function math_quest.norm_word(p text) returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(
    upper(translate(coalesce(p, ''), 'áéíóúüñàèìòùÁÉÍÓÚÜÑÀÈÌÒÙ', 'aeiouunaeiouAEIOUUNAEIOU')),
    '[^A-Z]', '', 'g')
$$;

-- Acepta el signo menos tipográfico y espacios; rechaza decimales y expresiones.
create function math_quest.norm_int(p text) returns numeric
language sql immutable set search_path = ''
as $$
  select case when v ~ '^[+-]?[0-9]{1,12}$' then v::numeric end
  from (select regexp_replace(translate(coalesce(p, ''), '−–—', '---'), '\s', '', 'g') as v) as x
$$;

-- Devuelve null si el formato no corresponde al tipo de respuesta.
create function math_quest.check_answer(q jsonb, p text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v numeric;
  w text;
begin
  if q->>'type' = 'integer' then
    v := math_quest.norm_int(p);
    if v is null then return null; end if;
    return v = math_quest.norm_int(q->>'answer');
  end if;
  w := math_quest.norm_word(p);
  if w = '' then return null; end if;
  return w = math_quest.norm_word(q->>'answer');
end
$$;

create function math_quest.num(p jsonb, fallback numeric, label text) returns numeric
language plpgsql immutable set search_path = ''
as $$
begin
  if p is null or jsonb_typeof(p) = 'null' then return fallback; end if;
  if jsonb_typeof(p) <> 'number' then
    raise exception using errcode = 'MQ100', message = label || ' debe ser un número.';
  end if;
  return (p #>> '{}')::numeric;
end
$$;

create function math_quest.check_question(q jsonb, label text) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  hints jsonb := coalesce(q->'hints', '[]'::jsonb);
begin
  if jsonb_typeof(q) is distinct from 'object' then
    raise exception using errcode = 'MQ100', message = label || ': cada reto debe ser un objeto.';
  end if;
  if coalesce(length(btrim(q->>'prompt')), 0) not between 1 and 3000 then
    raise exception using errcode = 'MQ100', message = label || ': falta el enunciado.';
  end if;
  if coalesce(q->>'type', '') not in ('integer', 'word') then
    raise exception using errcode = 'MQ100', message = label || ': type debe ser integer o word.';
  end if;
  if q->>'type' = 'integer' and math_quest.norm_int(q->>'answer') is null then
    raise exception using errcode = 'MQ100', message = label || ': la respuesta debe ser un entero.';
  end if;
  if q->>'type' = 'word' and math_quest.norm_word(q->>'answer') = '' then
    raise exception using errcode = 'MQ100', message = label || ': falta la respuesta.';
  end if;
  if jsonb_typeof(hints) <> 'array' or jsonb_array_length(hints) > 6 or exists (
    select 1 from jsonb_array_elements(hints) as h
    where jsonb_typeof(h) <> 'string' or length(btrim(h #>> '{}')) = 0
  ) then
    raise exception using errcode = 'MQ100', message = label || ': hints debe ser una lista de hasta 6 textos.';
  end if;
  return jsonb_build_object('prompt', btrim(q->>'prompt'), 'type', q->>'type',
    'answer', btrim(q->>'answer'), 'hints', hints);
end
$$;

create function math_quest.check_variants(v jsonb, label text) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  result jsonb;
begin
  if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v) not between 1 and 12 then
    raise exception using errcode = 'MQ100', message = label || ': variants debe tener entre 1 y 12 retos.';
  end if;
  select jsonb_agg(math_quest.check_question(x, label || ', variante ' || n) order by n)
  into result from jsonb_array_elements(v) with ordinality as e(x, n);
  return result;
end
$$;

create function math_quest.validate_config(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_teams jsonb;
  v_stations jsonb;
  v_final jsonb;
  v_factors jsonb;
  v_codes text[];
  academic numeric;
  station_points numeric;
  max_attempts numeric;
  cooldown numeric;
begin
  if jsonb_typeof(p) is distinct from 'object' then
    raise exception using errcode = 'MQ100', message = 'La configuración debe ser un objeto JSON.';
  end if;
  if octet_length(p::text) > 300000 then
    raise exception using errcode = 'MQ100', message = 'La configuración es demasiado grande.';
  end if;
  if coalesce(length(btrim(p->>'title')), 0) not between 1 and 120 then
    raise exception using errcode = 'MQ100', message = 'Falta el título del rally (máximo 120 caracteres).';
  end if;
  if coalesce(length(p->>'story'), 0) > 2000 then
    raise exception using errcode = 'MQ100', message = 'La historia admite hasta 2000 caracteres.';
  end if;

  if jsonb_typeof(p->'teams') is distinct from 'array' or jsonb_array_length(p->'teams') not between 2 and 8 then
    raise exception using errcode = 'MQ100', message = 'Configura entre 2 y 8 equipos.';
  end if;
  select jsonb_agg(jsonb_build_object(
      'name', btrim(x->>'name'), 'symbol', btrim(x->>'symbol'), 'color', btrim(x->>'color'),
      'members', coalesce(x->'members', '[]'::jsonb)) order by n)
  into v_teams from jsonb_array_elements(p->'teams') with ordinality as e(x, n);
  if exists (
    select 1 from jsonb_array_elements(v_teams) as x
    where coalesce(length(x->>'name'), 0) not between 1 and 40
      or coalesce(length(x->>'symbol'), 0) not between 1 and 4
      or coalesce(length(x->>'color'), 0) not between 1 and 24
      or jsonb_typeof(x->'members') <> 'array' or jsonb_array_length(x->'members') > 8
      or exists (select 1 from jsonb_array_elements(x->'members') as m
                 where jsonb_typeof(m) <> 'string' or length(btrim(m #>> '{}')) not between 1 and 60)
  ) then
    raise exception using errcode = 'MQ100',
      message = 'Cada equipo necesita nombre, símbolo y color; admite hasta 8 integrantes.';
  end if;
  if (select count(distinct lower(x->>'name')) from jsonb_array_elements(v_teams) as x) <> jsonb_array_length(v_teams) then
    raise exception using errcode = 'MQ100', message = 'Los nombres de los equipos deben ser distintos.';
  end if;

  if jsonb_typeof(p->'stations') is distinct from 'array' or jsonb_array_length(p->'stations') not between 1 and 8 then
    raise exception using errcode = 'MQ100', message = 'Configura entre 1 y 8 estaciones.';
  end if;
  select jsonb_agg(jsonb_build_object(
      'id', math_quest.norm_code(x->>'id'),
      'order', case when x->>'order' ~ '^[0-9]{1,2}$' then (x->>'order')::int end,
      'name', btrim(x->>'name'),
      'code', math_quest.norm_code(x->>'code'),
      'fragment', btrim(x->>'fragment'),
      'material', coalesce(btrim(x->>'material'), ''),
      'navigation', jsonb_build_object(
        'variants', math_quest.check_variants(x->'navigation'->'variants', 'Navegación a ' || coalesce(x->>'id', '?')),
        'clue', coalesce(btrim(x->'navigation'->>'clue'), ''),
        'reveal', btrim(x->'navigation'->>'reveal')),
      'challenge', jsonb_build_object(
        'variants', math_quest.check_variants(x->'challenge'->'variants', 'Reto de ' || coalesce(x->>'id', '?'))))
    order by case when x->>'order' ~ '^[0-9]{1,2}$' then (x->>'order')::int end, n)
  into v_stations from jsonb_array_elements(p->'stations') with ordinality as e(x, n);
  if exists (
    select 1 from jsonb_array_elements(v_stations) as x
    where x->>'id' !~ '^[A-Z0-9]{2,6}$' or x->>'id' = 'FIN'
      or x->>'order' is null
      or coalesce(length(x->>'name'), 0) not between 1 and 60
      or x->>'code' !~ '^[A-Z0-9]{4,12}$'
      or coalesce(x->>'fragment', '') !~ '^[0-9]$'
      or coalesce(length(x->'navigation'->>'reveal'), 0) not between 1 and 300
  ) then
    raise exception using errcode = 'MQ100', message =
      'Cada estación necesita id (2 a 6 letras o números, distinto de FIN), order, name, code (4 a 12 caracteres), fragment (un dígito) y navigation.reveal.';
  end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(v_stations) as x) <> jsonb_array_length(v_stations)
     or (select count(distinct x->>'order') from jsonb_array_elements(v_stations) as x) <> jsonb_array_length(v_stations) then
    raise exception using errcode = 'MQ100', message = 'Los id y los order de las estaciones deben ser distintos.';
  end if;

  if jsonb_typeof(p->'final') is distinct from 'object' then
    raise exception using errcode = 'MQ100', message = 'Falta la sección final.';
  end if;
  v_final := jsonb_build_object(
    'code', math_quest.norm_code(p->'final'->>'code'),
    'place', btrim(p->'final'->>'place'),
    'intro', coalesce(btrim(p->'final'->>'intro'), ''),
    'variants', math_quest.check_variants(p->'final'->'variants', 'Reto final'));
  if v_final->>'code' !~ '^[A-Z0-9]{4,12}$' or coalesce(length(v_final->>'place'), 0) not between 1 and 120 then
    raise exception using errcode = 'MQ100', message = 'El reto final necesita code (4 a 12 caracteres) y place.';
  end if;

  select array_agg(x->>'code') into v_codes from jsonb_array_elements(v_stations) as x;
  v_codes := v_codes || (v_final->>'code');
  if (select count(distinct c) from unnest(v_codes) as c) <> cardinality(v_codes) then
    raise exception using errcode = 'MQ100', message = 'Los códigos de llegada deben ser distintos.';
  end if;

  academic := math_quest.num(p->'scoring'->'academic', 70, 'scoring.academic');
  station_points := math_quest.num(p->'scoring'->'stations', 30, 'scoring.stations');
  if academic < 0 or station_points < 0 or academic + station_points <= 0 then
    raise exception using errcode = 'MQ100', message = 'La puntuación debe ser positiva.';
  end if;

  v_factors := coalesce(p->'hintFactors', '[1, 0.85, 0.7, 0.5, 0.25]'::jsonb);
  if jsonb_typeof(v_factors) <> 'array' or jsonb_array_length(v_factors) not between 1 and 7 or exists (
    select 1 from jsonb_array_elements(v_factors) with ordinality as e(f, n)
    where jsonb_typeof(f) <> 'number' or (f #>> '{}')::numeric not between 0 and 1
      or (n > 1 and (f #>> '{}')::numeric > (v_factors->>(n::int - 2))::numeric)
  ) then
    raise exception using errcode = 'MQ100', message = 'hintFactors debe ser una lista decreciente de valores entre 0 y 1.';
  end if;

  max_attempts := math_quest.num(p->'maxAttempts', 5, 'maxAttempts');
  cooldown := math_quest.num(p->'cooldownSeconds', 3, 'cooldownSeconds');
  if max_attempts not between 1 and 20 or max_attempts <> trunc(max_attempts) or cooldown not between 0 and 30 then
    raise exception using errcode = 'MQ100', message = 'maxAttempts va de 1 a 20 y cooldownSeconds de 0 a 30.';
  end if;

  return jsonb_build_object(
    'title', btrim(p->>'title'),
    'story', coalesce(btrim(p->>'story'), ''),
    'teams', v_teams,
    'stations', v_stations,
    'final', v_final,
    'scoring', jsonb_build_object('academic', academic, 'stations', station_points),
    'weights', jsonb_build_object(
      'navigation', math_quest.num(p->'weights'->'navigation', 0.5, 'weights.navigation'),
      'station', math_quest.num(p->'weights'->'station', 1, 'weights.station'),
      'final', math_quest.num(p->'weights'->'final', 2, 'weights.final')),
    'hintFactors', v_factors,
    'maxAttempts', max_attempts::int,
    'cooldownSeconds', cooldown);
end
$$;

-- Consultas auxiliares ------------------------------------------------------

create function math_quest.station(cfg jsonb, sid text) returns jsonb
language sql immutable set search_path = ''
as $$ select x from jsonb_array_elements(cfg->'stations') as x where x->>'id' = sid limit 1 $$;

create function math_quest.question(cfg jsonb, p_kind text, sid text, p_variant integer) returns jsonb
language sql immutable set search_path = ''
as $$
  select v->(p_variant % jsonb_array_length(v))
  from (select case p_kind
    when 'final' then cfg->'final'->'variants'
    when 'navigation' then math_quest.station(cfg, sid)->'navigation'->'variants'
    else math_quest.station(cfg, sid)->'challenge'->'variants' end as v) as x
$$;

create function math_quest.hint_factor(cfg jsonb, p_hints integer) returns numeric
language sql immutable set search_path = ''
as $$ select (cfg->'hintFactors'->>least(p_hints, jsonb_array_length(cfg->'hintFactors') - 1))::numeric $$;

create function math_quest.log(p_session uuid, p_team uuid, p_type text, p_detail jsonb default '{}'::jsonb)
returns void
language sql set search_path = ''
as $$ insert into math_quest.events (session, team, type, detail) values (p_session, p_team, p_type, p_detail) $$;

-- Puntaje: 70 × Σ(peso × factor de pistas) / Σ(pesos asignados) + 30 × estaciones trabajadas / estaciones.
-- Un reto agotado o no alcanzado vale 0. El desempate usa el componente académico y los retos sin pistas.
create function math_quest.team_scores(p_session uuid)
returns table (team uuid, academic numeric, stations numeric, total numeric, solved bigint, clean bigint, rank bigint)
language sql stable set search_path = ''
as $$
  with w as (
    select (c->'weights'->>'navigation')::numeric as wn, (c->'weights'->>'station')::numeric as ws,
      (c->'weights'->>'final')::numeric as wf, jsonb_array_length(c->'stations') as n,
      (c->'scoring'->>'academic')::numeric as sa, (c->'scoring'->>'stations')::numeric as ss
    from (select config as c from math_quest.sessions where id = p_session) as cfg
  ),
  per as (
    select tm.id,
      coalesce(sum(case when ch.status = 'solved' then ch.factor *
        case ch.kind when 'navigation' then w.wn when 'station' then w.ws else w.wf end end), 0) as num,
      count(ch.team) filter (where ch.kind = 'station' and ch.status in ('solved', 'exhausted')) as done,
      count(ch.team) filter (where ch.status = 'solved') as solved,
      count(ch.team) filter (where ch.status = 'solved' and ch.hints = 0) as clean
    from math_quest.teams as tm cross join w
    left join math_quest.challenges as ch on ch.team = tm.id
    where tm.session = p_session
    group by tm.id
  ),
  sc as (
    select per.id,
      case when w.n * (w.wn + w.ws) + w.wf > 0
        then w.sa * per.num / (w.n * (w.wn + w.ws) + w.wf) else 0 end as academic,
      w.ss * per.done / w.n as stations, per.solved, per.clean
    from per cross join w
  )
  select sc.id, sc.academic, sc.stations, sc.academic + sc.stations, sc.solved, sc.clean,
    rank() over (order by sc.academic + sc.stations desc, sc.academic desc, sc.clean desc)
  from sc
$$;

-- Transiciones --------------------------------------------------------------

-- Elige la estación pendiente con menos equipos dirigiéndose a ella o trabajando en ella.
create function math_quest.route_next(p_session uuid, p_team uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  cfg jsonb;
  v_phase text;
  tm math_quest.teams;
  nxt text;
  load bigint;
begin
  select config, phase into cfg, v_phase from math_quest.sessions where id = p_session;
  select * into tm from math_quest.teams where id = p_team;
  if v_phase in ('active', 'paused') then
    select x->>'id', (
        select count(*) from math_quest.teams as o
        where o.session = p_session and o.id <> tm.id and o.target = x->>'id'
          and o.stage in ('navigation', 'travelling', 'station'))
    into nxt, load
    from jsonb_array_elements(cfg->'stations') as x
    where not (x->>'id' = any (tm.visited))
    order by 2, random()
    limit 1;
  end if;
  if nxt is null then
    update math_quest.teams set stage = 'returning', target = 'FIN', stage_at = clock_timestamp(),
      place_revealed = false where id = tm.id;
    perform math_quest.log(p_session, tm.id, 'returning');
  else
    update math_quest.teams set stage = 'navigation', target = nxt, stage_at = clock_timestamp(),
      place_revealed = false where id = tm.id;
    insert into math_quest.challenges (team, session, kind, station, variant)
    values (tm.id, p_session, 'navigation', nxt, tm.idx) on conflict do nothing;
    perform math_quest.log(p_session, tm.id, 'navigation_assigned',
      jsonb_build_object('station', nxt, 'teams_already_there', load));
  end if;
end
$$;

create function math_quest.close_challenge(p_session uuid, p_team uuid, c math_quest.challenges, p_status text)
returns void
language plpgsql set search_path = ''
as $$
declare
  cfg jsonb;
begin
  select config into cfg from math_quest.sessions where id = p_session;
  update math_quest.challenges
  set status = p_status, closed_at = clock_timestamp(),
    factor = case when p_status = 'solved' then math_quest.hint_factor(cfg, c.hints) else 0 end
  where team = c.team and kind = c.kind and station = c.station and status = 'open';
  perform math_quest.log(p_session, p_team, 'challenge_closed', jsonb_build_object(
    'kind', c.kind, 'station', c.station, 'status', p_status, 'hints', c.hints, 'variant', c.variant + 1));

  if c.kind = 'navigation' then
    update math_quest.teams set stage = 'travelling', stage_at = clock_timestamp(),
      place_revealed = place_revealed or p_status <> 'solved'
    where id = p_team;
  elsif c.kind = 'station' then
    update math_quest.teams set visited = array_append(visited, c.station)
    where id = p_team and not (c.station = any (visited));
    perform math_quest.log(p_session, p_team, 'fragment_awarded', jsonb_build_object('station', c.station));
    perform math_quest.route_next(p_session, p_team);
  else
    update math_quest.teams set stage = 'finished', stage_at = clock_timestamp() where id = p_team;
    perform math_quest.log(p_session, p_team, 'final_completed', jsonb_build_object('status', p_status));
  end if;
end
$$;

create function math_quest.arrive(p_session uuid, p_team uuid, p_by_teacher boolean) returns void
language plpgsql set search_path = ''
as $$
declare
  tm math_quest.teams;
begin
  select * into tm from math_quest.teams where id = p_team;
  if tm.stage = 'travelling' then
    insert into math_quest.challenges (team, session, kind, station, variant)
    values (tm.id, p_session, 'station', tm.target, tm.idx) on conflict do nothing;
    update math_quest.teams set stage = 'station', stage_at = clock_timestamp() where id = tm.id;
    perform math_quest.log(p_session, tm.id, 'arrival_validated',
      jsonb_build_object('station', tm.target, 'by_teacher', p_by_teacher));
  elsif tm.stage = 'returning' then
    insert into math_quest.challenges (team, session, kind, station, variant)
    values (tm.id, p_session, 'final', 'FIN', tm.idx) on conflict do nothing;
    update math_quest.teams set stage = 'final', target = 'FIN', stage_at = clock_timestamp() where id = tm.id;
    perform math_quest.log(p_session, tm.id, 'final_unlocked', jsonb_build_object('by_teacher', p_by_teacher));
  end if;
end
$$;

create function math_quest.team_action(
  s math_quest.sessions, t math_quest.teams, p_action text, p_value text, p_request uuid
) returns text
language plpgsql set search_path = ''
as $$
declare
  cfg jsonb := s.config;
  c math_quest.challenges;
  q jsonb;
  ok boolean;
  v_kind text;
  v_code text;
  v_other text;
  v_level integer;
  prior math_quest.attempts;
begin
  if s.phase = 'lobby' then
    raise exception using errcode = 'MQ010', message = 'El rally todavía no comienza.';
  elsif s.phase = 'paused' then
    raise exception using errcode = 'MQ011', message = 'El rally está en pausa. Esperen la indicación del docente.';
  elsif s.phase = 'finished' then
    raise exception using errcode = 'MQ012', message = 'El rally terminó.';
  end if;

  -- Un reenvío por falla de red devuelve el resultado original sin contar otro intento.
  if p_action in ('answer', 'arrive') and p_request is not null then
    select * into prior from math_quest.attempts where team = t.id and request = p_request;
    if found then
      return case when prior.kind = 'arrival' then case when prior.correct then 'arrived' else 'wrong_code' end
        when prior.correct then 'correct' else 'incorrect' end;
    end if;
  end if;

  if p_action in ('answer', 'hint') then
    v_kind := case t.stage when 'navigation' then 'navigation' when 'station' then 'station'
      when 'final' then 'final' end;
    select * into c from math_quest.challenges as ch
    where ch.team = t.id and ch.kind = v_kind and ch.station = t.target and ch.status = 'open';
    if not found then
      raise exception using errcode = 'MQ013', message = 'No tienen un reto abierto en este momento.';
    end if;
    q := math_quest.question(cfg, c.kind, c.station, c.variant);
  end if;

  if p_action in ('answer', 'arrive') and exists (
    select 1 from math_quest.attempts as a
    where a.team = t.id and not a.correct
      and a.created_at > clock_timestamp() - make_interval(secs => (cfg->>'cooldownSeconds')::numeric)
  ) then
    raise exception using errcode = 'MQ014', message = 'Esperen unos segundos antes de volver a intentar.';
  end if;

  if p_action = 'answer' then
    ok := math_quest.check_answer(q, p_value);
    if ok is null then
      raise exception using errcode = 'MQ015', message = case when q->>'type' = 'integer'
        then 'Escriban un número entero, por ejemplo −12 o 40.'
        else 'Escriban la palabra con letras, sin números.' end;
    end if;
    insert into math_quest.attempts (session, team, kind, station, value, correct, request)
    values (s.id, t.id, c.kind, c.station, left(btrim(p_value), 60), ok, p_request);
    update math_quest.challenges set attempts = attempts + 1
    where team = c.team and kind = c.kind and station = c.station;
    if ok then
      perform math_quest.close_challenge(s.id, t.id, c, 'solved');
      return 'correct';
    elsif c.attempts + 1 >= (cfg->>'maxAttempts')::int then
      perform math_quest.close_challenge(s.id, t.id, c, 'exhausted');
      return 'exhausted';
    end if;
    return 'incorrect';

  elsif p_action = 'hint' then
    v_level := case when p_value ~ '^[0-9]{1,2}$' then p_value::int end;
    if v_level is not null and v_level <= c.hints then return 'hint'; end if;
    if v_level is null or v_level <> c.hints + 1 or v_level > jsonb_array_length(q->'hints') then
      raise exception using errcode = 'MQ016', message = 'Esa pista no está disponible.';
    end if;
    update math_quest.challenges set hints = v_level
    where team = c.team and kind = c.kind and station = c.station;
    perform math_quest.log(s.id, t.id, 'hint_requested',
      jsonb_build_object('kind', c.kind, 'station', c.station, 'level', v_level));
    return 'hint';

  elsif p_action = 'reveal' then
    if t.stage <> 'travelling' then
      raise exception using errcode = 'MQ017', message = 'Primero descifren el destino.';
    end if;
    if not t.place_revealed then
      update math_quest.teams set place_revealed = true where id = t.id;
      perform math_quest.log(s.id, t.id, 'place_revealed', jsonb_build_object('station', t.target));
    end if;
    return 'revealed';

  elsif p_action = 'arrive' then
    if t.stage not in ('travelling', 'returning') then
      raise exception using errcode = 'MQ018', message = 'Primero resuelvan el reto que tienen abierto.';
    end if;
    v_code := math_quest.norm_code(p_value);
    if v_code = '' then
      raise exception using errcode = 'MQ015', message = 'Escriban el código del cartel.';
    end if;
    ok := v_code = case when t.stage = 'travelling'
      then math_quest.station(cfg, t.target)->>'code' else cfg->'final'->>'code' end;
    insert into math_quest.attempts (session, team, kind, station, value, correct, request)
    values (s.id, t.id, 'arrival', t.target, left(v_code, 20), ok, p_request);
    if ok then
      perform math_quest.arrive(s.id, t.id, false);
      return 'arrived';
    end if;
    select x->>'id' into v_other from jsonb_array_elements(cfg->'stations') as x where x->>'code' = v_code;
    if v_other is null and v_code = cfg->'final'->>'code' then v_other := 'FIN'; end if;
    perform math_quest.log(s.id, t.id, 'arrival_rejected',
      jsonb_build_object('expected', t.target, 'matched', v_other));
    return case when v_other is not null then 'other_station' else 'wrong_code' end;
  end if;

  raise exception using errcode = 'MQ019', message = 'Acción desconocida.';
end
$$;

create function math_quest.admin_action(s math_quest.sessions, p_action text, p_value text) returns void
language plpgsql set search_path = ''
as $$
declare
  tm math_quest.teams;
  c math_quest.challenges;
begin
  if p_action in ('arrived', 'skip', 'release') then
    if coalesce(p_value, '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception using errcode = 'MQ030', message = 'Equipo inválido.';
    end if;
    select * into tm from math_quest.teams where session = s.id and id = p_value::uuid;
    if not found then
      raise exception using errcode = 'MQ030', message = 'Equipo inválido.';
    end if;
  end if;

  if p_action = 'start' then
    if s.phase <> 'lobby' then
      raise exception using errcode = 'MQ031', message = 'El rally ya comenzó.';
    end if;
    update math_quest.sessions set phase = 'active', started_at = clock_timestamp() where id = s.id;
    -- Asignación secuencial en orden aleatorio: cada equipo con celular recibe primero una estación libre.
    -- Los equipos sin celular reciben su destino al entrar (mq_room claim).
    if not exists (select 1 from math_quest.teams where session = s.id and claimed) then
      raise exception using errcode = 'MQ031', message = 'Ningún equipo ha entrado a la sala todavía.';
    end if;
    for tm in select * from math_quest.teams where session = s.id and claimed order by random() loop
      perform math_quest.route_next(s.id, tm.id);
    end loop;
    perform math_quest.log(s.id, null, 'session_started');

  elsif p_action = 'pause' then
    if s.phase not in ('active', 'recall') then
      raise exception using errcode = 'MQ031', message = 'Solo se puede pausar un rally en curso.';
    end if;
    update math_quest.sessions set phase = 'paused', paused_from = s.phase where id = s.id;
    perform math_quest.log(s.id, null, 'session_paused');

  elsif p_action = 'resume' then
    if s.phase <> 'paused' then
      raise exception using errcode = 'MQ031', message = 'El rally no está en pausa.';
    end if;
    update math_quest.sessions set phase = coalesce(paused_from, 'active'), paused_from = null where id = s.id;
    perform math_quest.log(s.id, null, 'session_resumed');

  elsif p_action = 'recall' then
    if s.phase <> 'active' then
      raise exception using errcode = 'MQ031', message = 'El regreso al salón solo se activa durante el rally.';
    end if;
    update math_quest.sessions set phase = 'recall' where id = s.id;
    update math_quest.challenges set status = 'not_reached', closed_at = clock_timestamp()
    where session = s.id and status = 'open' and kind = 'navigation';
    update math_quest.teams set stage = 'returning', target = 'FIN', stage_at = clock_timestamp(),
      place_revealed = false
    where session = s.id and stage in ('lobby', 'navigation', 'travelling');
    perform math_quest.log(s.id, null, 'session_recalled');

  elsif p_action = 'finish' then
    if s.phase in ('lobby', 'finished') then
      raise exception using errcode = 'MQ031', message = 'El rally no está en curso.';
    end if;
    update math_quest.challenges set status = 'not_reached', closed_at = clock_timestamp()
    where session = s.id and status = 'open';
    update math_quest.teams set stage = 'finished', stage_at = clock_timestamp()
    where session = s.id and stage <> 'finished';
    update math_quest.sessions set phase = 'finished', finished_at = clock_timestamp(), paused_from = null,
      notice = null
    where id = s.id;
    perform math_quest.log(s.id, null, 'session_finished');

  elsif p_action = 'announce' then
    update math_quest.sessions
    set notice = nullif(left(btrim(coalesce(p_value, '')), 280), ''), notice_at = clock_timestamp()
    where id = s.id;
    perform math_quest.log(s.id, null, 'notice', jsonb_build_object('text', left(btrim(coalesce(p_value, '')), 280)));

  elsif p_action = 'ranking' then
    update math_quest.sessions set show_ranking = not show_ranking where id = s.id;

  elsif p_action = 'arrived' then
    if s.phase in ('lobby', 'finished') or tm.stage not in ('travelling', 'returning') then
      raise exception using errcode = 'MQ032', message = 'Ese equipo no está en camino a una estación.';
    end if;
    perform math_quest.arrive(s.id, tm.id, true);
    perform math_quest.log(s.id, tm.id, 'teacher_override', jsonb_build_object('action', 'arrived'));

  elsif p_action = 'skip' then
    if s.phase in ('lobby', 'finished') then
      raise exception using errcode = 'MQ032', message = 'El rally no está en curso.';
    end if;
    select * into c from math_quest.challenges where team = tm.id and status = 'open' limit 1;
    if not found then
      raise exception using errcode = 'MQ032', message = 'Ese equipo no tiene un reto abierto.';
    end if;
    perform math_quest.close_challenge(s.id, tm.id, c, 'skipped');
    perform math_quest.log(s.id, tm.id, 'teacher_override',
      jsonb_build_object('action', 'skip', 'kind', c.kind, 'station', c.station));

  elsif p_action = 'release' then
    update math_quest.teams set claimed = false, seen = null, join_request = null, token = gen_random_uuid()
    where id = tm.id;
    perform math_quest.log(s.id, tm.id, 'device_released');

  else
    raise exception using errcode = 'MQ019', message = 'Acción desconocida.';
  end if;
end
$$;

-- Vista filtrada por rol ----------------------------------------------------

create function math_quest.state(p_session uuid, p_role text, p_team uuid, p_result text) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  s math_quest.sessions;
  cfg jsonb;
  t math_quest.teams;
  c math_quest.challenges;
  q jsonb;
  st jsonb;
  me jsonb;
  scores boolean;
  v_out jsonb;
begin
  select * into s from math_quest.sessions where id = p_session;
  cfg := s.config;
  scores := p_role = 'admin' or s.show_ranking or s.phase = 'finished';

  v_out := jsonb_build_object(
    'session', s.id, 'title', s.title, 'story', cfg->>'story', 'phase', s.phase,
    'now', clock_timestamp(), 'started_at', s.started_at, 'finished_at', s.finished_at,
    'notice', s.notice, 'notice_at', s.notice_at, 'show_ranking', s.show_ranking,
    'station_count', jsonb_array_length(cfg->'stations'), 'role', p_role, 'result', p_result,
    'teams', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', tm.id, 'name', tm.name, 'symbol', tm.symbol, 'color', tm.color,
        'claimed', tm.claimed,
        'online', tm.claimed and coalesce(tm.seen > clock_timestamp() - interval '25 seconds', false),
        'stage', tm.stage, 'fragments', cardinality(tm.visited),
        'score', case when scores then jsonb_build_object('total', sc.total, 'academic', sc.academic,
          'stations', sc.stations, 'rank', sc.rank, 'solved', sc.solved, 'clean', sc.clean) end,
        'detail', case when p_role = 'admin' then jsonb_build_object(
          'members', to_jsonb(tm.members), 'target', tm.target,
          'target_name', case when tm.target = 'FIN' then cfg->'final'->>'place'
            else math_quest.station(cfg, tm.target)->>'name' end,
          'stage_at', tm.stage_at, 'seen', tm.seen, 'place_revealed', tm.place_revealed,
          'visited', to_jsonb(tm.visited),
          'challenge', (select jsonb_build_object('kind', ch.kind, 'hints', ch.hints,
              'attempts', ch.attempts, 'opened_at', ch.opened_at)
            from math_quest.challenges as ch where ch.team = tm.id and ch.status = 'open' limit 1)) end
      ) order by tm.idx), '[]'::jsonb)
      from math_quest.teams as tm
      left join math_quest.team_scores(p_session) as sc on sc.team = tm.id
      where tm.session = p_session));

  if p_role = 'admin' then
    v_out := v_out || jsonb_build_object(
      'room', s.room_code, 'projector', s.projector,
      'max_attempts', (cfg->>'maxAttempts')::int,
      'stations', (select jsonb_agg(jsonb_build_object('id', x->>'id', 'name', x->>'name', 'order', x->'order'))
        from jsonb_array_elements(cfg->'stations') as x),
      'events', (select coalesce(jsonb_agg(e order by e.id desc), '[]'::jsonb) from (
        select ev.id, ev.type, ev.detail, ev.created_at, tm.name as team
        from math_quest.events as ev left join math_quest.teams as tm on tm.id = ev.team
        where ev.session = p_session order by ev.id desc limit 30) as e));
  end if;

  -- El proyector muestra el QR de la sala; ese código solo permite ocupar equipos libres.
  if p_role = 'projector' and s.phase <> 'finished' then
    v_out := v_out || jsonb_build_object('room', s.room_code);
  end if;

  if p_role = 'team' then
    select * into t from math_quest.teams where id = p_team;
    select * into c from math_quest.challenges as ch where ch.team = t.id and ch.status = 'open'
    order by ch.opened_at desc limit 1;
    if found then q := math_quest.question(cfg, c.kind, c.station, c.variant); end if;
    st := case when t.target = 'FIN' then null else math_quest.station(cfg, t.target) end;

    me := jsonb_build_object(
      'id', t.id, 'idx', t.idx, 'name', t.name, 'symbol', t.symbol, 'color', t.color,
      'members', to_jsonb(t.members), 'stage', t.stage, 'visited', cardinality(t.visited),
      'vault', (select jsonb_agg(jsonb_build_object(
          'order', x->'order',
          'name', case when x->>'id' = any (t.visited) then x->>'name' end,
          'short', case when x->>'id' = any (t.visited) then x->>'id' end,
          'fragment', case when x->>'id' = any (t.visited) then x->>'fragment' end) order by n)
        from jsonb_array_elements(cfg->'stations') with ordinality as e(x, n)),
      'code', case when cardinality(t.visited) = jsonb_array_length(cfg->'stations') then
        (select string_agg(x->>'fragment', '' order by n) from jsonb_array_elements(cfg->'stations') with ordinality as e(x, n)) end,
      'challenge', case when c.team is not null then jsonb_build_object(
        'kind', c.kind, 'station_name', case when c.kind = 'station' then st->>'name' end,
        'prompt', q->>'prompt', 'type', q->>'type',
        'hints', (select coalesce(jsonb_agg(h order by i), '[]'::jsonb)
          from jsonb_array_elements_text(q->'hints') with ordinality as x(h, i) where i <= c.hints),
        'hints_used', c.hints, 'hints_total', jsonb_array_length(q->'hints'),
        'attempts', c.attempts, 'max_attempts', (cfg->>'maxAttempts')::int,
        'factor', math_quest.hint_factor(cfg, c.hints),
        'next_factor', case when c.hints < jsonb_array_length(q->'hints')
          then math_quest.hint_factor(cfg, c.hints + 1) end,
        'final_intro', case when c.kind = 'final' then cfg->'final'->>'intro' end) end,
      'travel', case
        when t.stage = 'travelling' then jsonb_build_object(
          'nav_status', (select ch.status from math_quest.challenges as ch
                   where ch.team = t.id and ch.kind = 'navigation' and ch.station = t.target),
          'answer', math_quest.question(cfg, 'navigation', t.target, t.idx)->>'answer',
          'clue', st->'navigation'->>'clue',
          'reveal', case when t.place_revealed then st->'navigation'->>'reveal' end)
        when t.stage = 'returning' then jsonb_build_object('reveal', cfg->'final'->>'place', 'returning', true)
        end);
    v_out := v_out || jsonb_build_object('me', me);
  end if;
  return v_out;
end
$$;

create function math_quest.materials(s math_quest.sessions) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'title', s.title, 'story', s.config->>'story',
    'teams', s.config->'teams',
    'stations', (select jsonb_agg(jsonb_build_object(
        'id', x->>'id', 'order', x->'order', 'name', x->>'name', 'code', x->>'code',
        'fragment', x->>'fragment', 'material', x->>'material',
        'clue', x->'navigation'->>'clue', 'reveal', x->'navigation'->>'reveal',
        'navigation', (select jsonb_agg(jsonb_build_object('answer', v->>'answer')) from jsonb_array_elements(x->'navigation'->'variants') as v),
        'answers', (select jsonb_agg(v->>'answer') from jsonb_array_elements(x->'challenge'->'variants') as v)))
      from jsonb_array_elements(s.config->'stations') as x),
    'final', jsonb_build_object('code', s.config->'final'->>'code', 'place', s.config->'final'->>'place',
      'answers', (select jsonb_agg(v->>'answer') from jsonb_array_elements(s.config->'final'->'variants') as v)))
$$;

create function math_quest.export(s math_quest.sessions) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'title', s.title, 'started_at', s.started_at, 'finished_at', s.finished_at,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('team', tm.name, 'symbol', tm.symbol,
        'members', cardinality(tm.members), 'fragments', cardinality(tm.visited), 'stage', tm.stage,
        'academic', sc.academic, 'stations', sc.stations, 'total', sc.total, 'rank', sc.rank,
        'solved', sc.solved, 'solved_without_hints', sc.clean) order by sc.rank, tm.idx), '[]'::jsonb)
      from math_quest.teams as tm join math_quest.team_scores(s.id) as sc on sc.team = tm.id
      where tm.session = s.id),
    'challenges', (select coalesce(jsonb_agg(jsonb_build_object('team', tm.name, 'kind', ch.kind,
        'station', ch.station, 'variant', ch.variant + 1, 'status', ch.status, 'hints', ch.hints,
        'attempts', ch.attempts, 'factor', ch.factor, 'opened_at', ch.opened_at, 'closed_at', ch.closed_at,
        'seconds', extract(epoch from ch.closed_at - ch.opened_at)) order by tm.idx, ch.opened_at), '[]'::jsonb)
      from math_quest.challenges as ch join math_quest.teams as tm on tm.id = ch.team where ch.session = s.id),
    'attempts', (select coalesce(jsonb_agg(jsonb_build_object('team', tm.name, 'kind', a.kind,
        'station', a.station, 'value', a.value, 'correct', a.correct, 'created_at', a.created_at)
        order by a.id), '[]'::jsonb)
      from math_quest.attempts as a join math_quest.teams as tm on tm.id = a.team where a.session = s.id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('team', tm.name, 'type', ev.type,
        'detail', ev.detail, 'created_at', ev.created_at) order by ev.id), '[]'::jsonb)
      from math_quest.events as ev left join math_quest.teams as tm on tm.id = ev.team where ev.session = s.id))
$$;

-- RPC públicas ---------------------------------------------------------------

create function public.mq_create(p_setup uuid, p_config jsonb, p_request uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cfg jsonb;
  s math_quest.sessions;
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception using errcode = 'MQ020', message = 'Clave docente inválida.';
  end if;
  if p_request is not null then
    select * into s from math_quest.sessions where create_request = p_request;
    if found then
      return jsonb_build_object('id', s.id, 'admin', s.admin, 'room', s.room_code, 'projector', s.projector);
    end if;
  end if;
  cfg := math_quest.validate_config(p_config);
  insert into math_quest.sessions (title, config, create_request)
  values (cfg->>'title', cfg, p_request) returning * into s;
  insert into math_quest.teams (session, idx, name, symbol, color, members)
  select s.id, n - 1, x->>'name', x->>'symbol', x->>'color',
    array(select jsonb_array_elements_text(x->'members'))
  from jsonb_array_elements(cfg->'teams') with ordinality as e(x, n);
  perform math_quest.log(s.id, null, 'session_created');
  return jsonb_build_object('id', s.id, 'admin', s.admin, 'room', s.room_code, 'projector', s.projector);
end
$$;

-- Lista los rallies del docente para recuperar el acceso desde otro dispositivo.
create function public.mq_teacher(p_setup uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception using errcode = 'MQ020', message = 'Clave docente inválida.';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'phase', phase,
      'created_at', created_at, 'admin', admin) order by created_at desc), '[]'::jsonb)
    from (select * from math_quest.sessions order by created_at desc limit 12) as x);
end
$$;

create function public.mq_room(p_session uuid, p_code uuid, p_action text,
  p_team uuid default null, p_request uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  s math_quest.sessions;
  v_token uuid;
begin
  if p_action = 'claim' then
    select * into s from math_quest.sessions where id = p_session and room_code = p_code for update;
  else
    select * into s from math_quest.sessions where id = p_session and room_code = p_code;
  end if;
  if not found then
    raise exception using errcode = 'MQ040', message = 'El enlace de la sala no es válido.';
  end if;
  if s.phase = 'finished' then
    raise exception using errcode = 'MQ041', message = 'Este rally ya terminó.';
  end if;

  if p_action = 'list' then
    return jsonb_build_object('title', s.title, 'phase', s.phase, 'teams', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'symbol', symbol,
        'color', color, 'available', not claimed) order by idx), '[]'::jsonb)
      from math_quest.teams where session = p_session));
  elsif p_action = 'claim' then
    if p_request is null then
      raise exception using errcode = 'MQ042', message = 'Vuelve a elegir tu equipo.';
    end if;
    -- Recupera la credencial si se perdió la respuesta de red.
    select token into v_token from math_quest.teams
    where session = p_session and id = p_team and claimed and join_request = p_request;
    if found then return jsonb_build_object('token', v_token); end if;
    update math_quest.teams
    set claimed = true, token = gen_random_uuid(), join_request = p_request, seen = clock_timestamp()
    where session = p_session and id = p_team and not claimed
    returning token into v_token;
    if not found then
      raise exception using errcode = 'MQ043',
        message = 'Ese equipo ya tiene un celular conectado. Si cambiaron de celular, pidan al docente que lo libere.';
    end if;
    perform math_quest.log(p_session, p_team, 'team_joined');
    -- Un equipo que entra con el rally en curso recibe su destino en ese momento.
    if s.phase in ('active', 'paused') and exists (
      select 1 from math_quest.teams where id = p_team and stage = 'lobby'
    ) then
      perform math_quest.route_next(p_session, p_team);
    elsif s.phase = 'recall' then
      update math_quest.teams set stage = 'returning', target = 'FIN', stage_at = clock_timestamp()
      where id = p_team and stage = 'lobby';
    end if;
    return jsonb_build_object('token', v_token);
  end if;
  raise exception using errcode = 'MQ019', message = 'Acción desconocida.';
end
$$;

create function public.mq_action(p_session uuid, p_token uuid, p_action text,
  p_value text default null, p_request uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  s math_quest.sessions;
  t math_quest.teams;
  v_role text;
  v_result text;
begin
  -- Las mutaciones se serializan por sesión con un bloqueo de fila.
  if p_action = 'state' then
    select * into s from math_quest.sessions where id = p_session;
  else
    select * into s from math_quest.sessions where id = p_session for update;
  end if;
  if not found then
    raise exception using errcode = 'MQ001', message = 'La sesión no existe.';
  end if;

  if p_token = s.admin then
    v_role := 'admin';
  elsif p_token = s.projector then
    v_role := 'projector';
  else
    select * into t from math_quest.teams where session = p_session and token = p_token and claimed;
    if not found then
      raise exception using errcode = 'MQ002',
        message = 'Este celular ya no tiene acceso al equipo. Vuelvan a entrar con el QR de la sala.';
    end if;
    v_role := 'team';
    update math_quest.teams set seen = clock_timestamp() where id = t.id;
  end if;

  if p_action <> 'state' then
    if v_role = 'team' then
      v_result := math_quest.team_action(s, t, p_action, p_value, p_request);
    elsif v_role = 'admin' then
      if p_action = 'materials' then return math_quest.materials(s); end if;
      if p_action = 'export' then return math_quest.export(s); end if;
      perform math_quest.admin_action(s, p_action, p_value);
    else
      raise exception using errcode = 'MQ003', message = 'La vista de proyección es de solo lectura.';
    end if;
  end if;
  return math_quest.state(p_session, v_role, t.id, v_result);
end
$$;

revoke execute on all functions in schema math_quest from public, anon, authenticated;
revoke execute on function public.mq_create(uuid, jsonb, uuid) from public;
revoke execute on function public.mq_teacher(uuid) from public;
revoke execute on function public.mq_room(uuid, uuid, text, uuid, uuid) from public;
revoke execute on function public.mq_action(uuid, uuid, text, text, uuid) from public;
grant execute on function public.mq_create(uuid, jsonb, uuid) to anon, authenticated, service_role;
grant execute on function public.mq_teacher(uuid) to anon, authenticated, service_role;
grant execute on function public.mq_room(uuid, uuid, text, uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.mq_action(uuid, uuid, text, text, uuid) to anon, authenticated, service_role;
