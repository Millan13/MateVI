-- Math Quest: integrantes registrados por cada equipo y confirmación del lugar de destino.
-- 1. Al entrar, el equipo escribe los nombres de sus integrantes (acción 'members' de mq_action).
-- 2. Tras descifrar la palabra, el equipo escribe a dónde cree que va (acción 'place'). Se aceptan los
--    sinónimos de navigation.places y faltas leves de ortografía. Con 3 intentos fallidos se muestra el lugar.
-- Cambio aditivo: las salas creadas antes siguen funcionando (sin sinónimos se acepta el nombre de la estación).

set local lock_timeout = '3s';

alter table math_quest.teams add column place_ok boolean not null default false;

alter table math_quest.attempts drop constraint attempts_kind_check;
alter table math_quest.attempts add constraint attempts_kind_check
  check (kind in ('navigation', 'station', 'final', 'arrival', 'place'));

-- Comparación de lugares ------------------------------------------------------
-- Misma regla que normalizePlace y matchPlace de apps/math-quest/logic.js.

create function math_quest.norm_place(p text) returns text
language sql immutable set search_path = ''
as $$
  select coalesce(string_agg(w, ' ' order by i), '')
  from regexp_split_to_table(
      regexp_replace(lower(translate(coalesce(p, ''), 'áéíóúüñàèìòùâêîôûäëïöÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÄËÏÖ',
        'aeiouunaeiouaeiouaeioAEIOUUNAEIOUAEIOUAEIO')), '[^a-z0-9]+', ' ', 'g'),
      ' ') with ordinality as x(w, i)
  where w <> '' and w <> all (array['el', 'la', 'los', 'las', 'lo', 'de', 'del', 'al', 'a', 'en', 'y', 'o', 'u',
    'un', 'una', 'unos', 'unas', 'the', 'hacia', 'para', 'por', 'con', 'su', 'sus'])
$$;

create function math_quest.levenshtein(a text, b text) returns integer
language plpgsql immutable set search_path = ''
as $$
declare
  la integer := length(a);
  lb integer := length(b);
  prev integer[];
  cur integer[];
begin
  if a = b then return 0; end if;
  if la = 0 then return lb; end if;
  if lb = 0 then return la; end if;
  prev := array(select generate_series(0, lb));
  for i in 1..la loop
    cur := array[i];
    for j in 1..lb loop
      cur := cur || least(prev[j + 1] + 1, cur[j] + 1,
        prev[j] + case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end);
    end loop;
    prev := cur;
  end loop;
  return prev[lb + 1];
end
$$;

-- «lab» exige exactitud; «biblioteca» admite 2 errores.
create function math_quest.place_tol(n integer) returns integer
language sql immutable set search_path = ''
as $$ select case when n <= 3 then 0 when n <= 5 then 1 when n <= 10 then 2 else 3 end $$;

-- ¿El texto ya normalizado menciona el sinónimo? Revisa el texto completo y cada ventana de palabras.
create function math_quest.mentions_place(p_input text, p_alias text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  a text := math_quest.norm_place(p_alias);
  tol integer;
  words text[];
  size integer;
begin
  if coalesce(p_input, '') = '' or a = '' then return false; end if;
  tol := math_quest.place_tol(length(a));
  if math_quest.levenshtein(p_input, a) <= tol then return true; end if;
  words := string_to_array(p_input, ' ');
  size := cardinality(string_to_array(a, ' '));
  for i in 1..(cardinality(words) - size + 1) loop
    if math_quest.levenshtein(array_to_string(words[i:i + size - 1], ' '), a) <= tol then return true; end if;
  end loop;
  return false;
end
$$;

-- 'ok', 'other' (otro destino del rally), 'multiple' (varios lugares a la vez), 'no' o 'empty'.
create function math_quest.place_match(cfg jsonb, p_target text, p_value text) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  v text := left(math_quest.norm_place(p_value), 80);
  hits text[];
begin
  if v = '' then return 'empty'; end if;
  select coalesce(array_agg(x->>'id'), '{}') into hits
  from jsonb_array_elements(cfg->'stations') as x
  where math_quest.mentions_place(v, x->>'name') or exists (
    select 1 from jsonb_array_elements_text(coalesce(x->'navigation'->'places', '[]'::jsonb)) as pl
    where math_quest.mentions_place(v, pl));
  if cardinality(hits) > 1 then return 'multiple'; end if;
  if p_target = any (hits) then return 'ok'; end if;
  return case when cardinality(hits) > 0 then 'other' else 'no' end;
end
$$;

-- Integrantes ---------------------------------------------------------------

create function math_quest.set_members(s math_quest.sessions, t math_quest.teams, p_value text) returns void
language plpgsql set search_path = ''
as $$
declare
  v jsonb;
  names text[];
begin
  if s.phase = 'finished' then
    raise exception using errcode = 'MQ012', message = 'El rally terminó.';
  end if;
  begin
    v := p_value::jsonb;
  exception when others then
    v := null;
  end;
  if jsonb_typeof(v) is distinct from 'array' then
    raise exception using errcode = 'MQ015', message = 'Escriban al menos un nombre.';
  end if;
  select coalesce(array_agg(n order by i), '{}') into names from (
    select distinct on (k) n, i from (
      select left(btrim(regexp_replace(e #>> '{}', '\s+', ' ', 'g')), 40) as n, i,
        lower(translate(btrim(regexp_replace(e #>> '{}', '\s+', ' ', 'g')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) as k
      from jsonb_array_elements(v) with ordinality as x(e, i)
      where jsonb_typeof(e) = 'string') as y
    where n <> ''
    order by k, i) as z;
  if cardinality(names) = 0 then
    raise exception using errcode = 'MQ015', message = 'Escriban al menos un nombre.';
  end if;
  if cardinality(names) > 8 then
    raise exception using errcode = 'MQ015', message = 'Cada equipo admite hasta 8 integrantes.';
  end if;
  update math_quest.teams set members = names where id = t.id;
  perform math_quest.log(s.id, t.id, 'members_set', jsonb_build_object('count', cardinality(names)));
end
$$;

-- Funciones actualizadas ----------------------------------------------------

create or replace function math_quest.validate_config(p jsonb) returns jsonb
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
        'reveal', btrim(x->'navigation'->>'reveal'),
        'places', coalesce((select jsonb_agg(btrim(v #>> '{}'))
          from jsonb_array_elements(case when jsonb_typeof(x->'navigation'->'places') = 'array'
            then x->'navigation'->'places' else '[]'::jsonb end) as v), '[]'::jsonb)),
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
  if exists (
    select 1 from jsonb_array_elements(p->'stations') as x
    where x->'navigation' ? 'places' and (
      jsonb_typeof(x->'navigation'->'places') <> 'array'
      or jsonb_array_length(x->'navigation'->'places') > 20
      or exists (select 1 from jsonb_array_elements(x->'navigation'->'places') as v
                 where jsonb_typeof(v) <> 'string' or length(btrim(v #>> '{}')) not between 2 and 60))
  ) then
    raise exception using errcode = 'MQ100', message =
      'navigation.places debe ser una lista de hasta 20 nombres del lugar, de 2 a 60 caracteres cada uno.';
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


create or replace function math_quest.route_next(p_session uuid, p_team uuid) returns void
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
      place_revealed = false, place_ok = false where id = tm.id;
    perform math_quest.log(p_session, tm.id, 'returning');
  else
    update math_quest.teams set stage = 'navigation', target = nxt, stage_at = clock_timestamp(),
      place_revealed = false, place_ok = false where id = tm.id;
    insert into math_quest.challenges (team, session, kind, station, variant)
    values (tm.id, p_session, 'navigation', nxt, tm.idx) on conflict do nothing;
    perform math_quest.log(p_session, tm.id, 'navigation_assigned',
      jsonb_build_object('station', nxt, 'teams_already_there', load));
  end if;
end
$$;


create or replace function math_quest.team_action(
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
  v_place text;
  v_tries integer;
begin
  if s.phase = 'lobby' then
    raise exception using errcode = 'MQ010', message = 'El rally todavía no comienza.';
  elsif s.phase = 'paused' then
    raise exception using errcode = 'MQ011', message = 'El rally está en pausa. Esperen la indicación del docente.';
  elsif s.phase = 'finished' then
    raise exception using errcode = 'MQ012', message = 'El rally terminó.';
  end if;

  -- Un reenvío por falla de red devuelve el resultado original sin contar otro intento.
  if p_action in ('answer', 'arrive', 'place') and p_request is not null then
    select * into prior from math_quest.attempts where team = t.id and request = p_request;
    if found then
      return case when prior.kind = 'arrival' then case when prior.correct then 'arrived' else 'wrong_code' end
        when prior.kind = 'place' then case when prior.correct then 'place_ok' else 'place_wrong' end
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

  if p_action in ('answer', 'arrive', 'place') and exists (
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

  -- El equipo escribe a dónde cree que va. Se aceptan sinónimos y faltas leves de ortografía.
  elsif p_action = 'place' then
    if t.stage <> 'travelling' then
      raise exception using errcode = 'MQ017', message = 'Primero descifren el destino.';
    end if;
    if t.place_ok or t.place_revealed then return 'place_ok'; end if;
    v_place := math_quest.place_match(cfg, t.target, p_value);
    if v_place = 'empty' then
      raise exception using errcode = 'MQ015', message = 'Escriban el nombre del lugar.';
    end if;
    insert into math_quest.attempts (session, team, kind, station, value, correct, request)
    values (s.id, t.id, 'place', t.target, left(btrim(p_value), 60), v_place = 'ok', p_request);
    select count(*) into v_tries from math_quest.attempts
    where team = t.id and kind = 'place' and station = t.target;
    if v_place = 'ok' then
      update math_quest.teams set place_ok = true where id = t.id;
      perform math_quest.log(s.id, t.id, 'place_confirmed', jsonb_build_object('station', t.target, 'tries', v_tries));
      return 'place_ok';
    end if;
    perform math_quest.log(s.id, t.id, 'place_rejected', jsonb_build_object('station', t.target, 'result', v_place));
    if v_tries >= 3 then
      update math_quest.teams set place_revealed = true where id = t.id;
      perform math_quest.log(s.id, t.id, 'place_revealed', jsonb_build_object('station', t.target, 'auto', true));
      return 'place_exhausted';
    end if;
    return case v_place when 'other' then 'place_other' when 'multiple' then 'place_multiple' else 'place_wrong' end;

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


create or replace function math_quest.state(p_session uuid, p_role text, p_team uuid, p_result text) returns jsonb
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
          'stage_at', tm.stage_at, 'seen', tm.seen, 'place_revealed', tm.place_revealed, 'place_ok', tm.place_ok,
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
          'reveal', case when t.place_revealed or t.place_ok then st->'navigation'->>'reveal' end,
          'place_ok', t.place_ok, 'place_revealed', t.place_revealed,
          'place_tries', (select count(*) from math_quest.attempts as a
            where a.team = t.id and a.kind = 'place' and a.station = t.target),
          'place_max', 3)
        when t.stage = 'returning' then jsonb_build_object('reveal', cfg->'final'->>'place', 'returning', true)
        end);
    v_out := v_out || jsonb_build_object('me', me);
  end if;
  return v_out;
end
$$;


create or replace function math_quest.export(s math_quest.sessions) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'title', s.title, 'started_at', s.started_at, 'finished_at', s.finished_at,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('team', tm.name, 'symbol', tm.symbol,
        'members', cardinality(tm.members), 'names', array_to_string(tm.members, ', '), 'fragments', cardinality(tm.visited), 'stage', tm.stage,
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


create or replace function public.mq_action(p_session uuid, p_token uuid, p_action text,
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
    if v_role = 'team' and p_action = 'members' then
      perform math_quest.set_members(s, t, p_value);
      v_result := 'members_saved';
    elsif v_role = 'team' then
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
revoke execute on function public.mq_action(uuid, uuid, text, text, uuid) from public;
grant execute on function public.mq_action(uuid, uuid, text, text, uuid) to anon, authenticated, service_role;
