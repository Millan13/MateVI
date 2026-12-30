-- Juego familiar. Esquema aditivo: no modifica math_duel ni math_quest; solo lee la clave docente.
-- Las preguntas (familia.bank) se cargan por separado para que las respuestas no queden en Git.
create schema familia;

create table familia.bank (id int primary key default 1 check (id = 1), data jsonb not null);

create table familia.games (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  host uuid not null default gen_random_uuid(),
  screen uuid not null default gen_random_uuid(),
  code uuid not null default gen_random_uuid(),
  questions jsonb not null,
  pos int not null default 0,
  turn int not null default 1,
  phase text not null default 'lobby' check (phase in ('lobby','question','reveal','finished')),
  show_all boolean not null default false,
  created timestamptz not null default now()
);

create table familia.teams (
  id uuid primary key default gen_random_uuid(),
  game uuid not null references familia.games on delete cascade,
  name text not null,
  emoji text not null,
  token uuid not null default gen_random_uuid(),
  request uuid not null,
  bonus int not null default 0,
  joined timestamptz not null default now(),
  seen timestamptz not null default now(),
  unique (game, request)
);

create table familia.answers (
  game uuid not null references familia.games on delete cascade,
  pos int not null,
  turn int not null,
  team uuid not null references familia.teams on delete cascade,
  value text not null,
  match int,
  correct boolean not null default false,
  points int not null default 0,
  at timestamptz not null default clock_timestamp(),
  primary key (game, pos, turn, team)
);

alter table familia.bank enable row level security;
alter table familia.games enable row level security;
alter table familia.teams enable row level security;
alter table familia.answers enable row level security;

-- Minúsculas, sin acentos, sin signos ni artículos, sin plural simple.
create function familia.norm(t text) returns text language sql immutable set search_path = '' as $$
  select coalesce(string_agg(regexp_replace(w, '(.{3,})s$', '\1'), ' ' order by i), '')
  from regexp_split_to_table(
    regexp_replace(translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüñç', 'aaaaaeeeeiiiiooooouuuunc'),
      '[^a-z0-9]+', ' ', 'g'), ' ') with ordinality as s(w, i)
  where w not in ('', 'el', 'la', 'lo', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'a', 'al', 'con', 'su', 'en', 'mi')
$$;

-- Índice (desde 0) de la fila del tablero que coincide con la respuesta, o null.
create function familia.feud_match(q jsonb, v text) returns int language sql immutable set search_path = '' as $$
  select (a.i - 1)::int
  from jsonb_array_elements(q->'answers') with ordinality as a(item, i)
  cross join lateral jsonb_array_elements_text(jsonb_build_array(a.item->>'t') || coalesce(a.item->'alt', '[]')) as s(word)
  where familia.norm(v) <> '' and familia.norm(s.word) <> ''
    and position(' ' || familia.norm(s.word) || ' ' in ' ' || familia.norm(v) || ' ') > 0
  order by (familia.norm(s.word) = familia.norm(v)) desc, a.i
  limit 1
$$;

-- Calcula los puntos del turno actual al revelar.
create function familia.score(p_game uuid) returns void language plpgsql set search_path = '' as $$
declare g familia.games; q jsonb; first_team uuid;
begin
  select * into g from familia.games where id = p_game;
  q := g.questions->g.pos;
  if q->>'type' = 'choice' then
    update familia.answers set correct = (value = q->>'answer'), points = case when value = q->>'answer' then 100 else 0 end
    where game = p_game and pos = g.pos and turn = g.turn;
    -- Bono de rapidez, salvo en las preguntas marcadas como sin prisa (peques).
    if not coalesce((q->>'calm')::boolean, false) then
      select team into first_team from familia.answers
      where game = p_game and pos = g.pos and turn = g.turn and correct order by at limit 1;
      update familia.answers set points = 150 where game = p_game and pos = g.pos and turn = g.turn and team = first_team;
    end if;
  else
    -- Cada equipo cobra una fila del tablero una sola vez.
    update familia.answers a set match = m.match, correct = m.match is not null,
      points = case when m.match is null or exists (
          select 1 from familia.answers b where b.game = a.game and b.pos = a.pos and b.turn < a.turn and b.team = a.team and b.match = m.match)
        then 0 else (q->'answers'->m.match->>'p')::int end
    from (select team, familia.feud_match(q, value) as match from familia.answers
          where game = p_game and pos = g.pos and turn = g.turn) m
    where a.game = p_game and a.pos = g.pos and a.turn = g.turn and a.team = m.team;
  end if;
end
$$;

create function familia.check_setup(p_setup uuid) returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception using errcode = 'FM001', message = 'Clave inválida.';
  end if;
end
$$;

create function public.fm_create(p_setup uuid, p_title text, p_extra jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare list jsonb; g familia.games; q jsonb;
begin
  perform familia.check_setup(p_setup);
  if jsonb_typeof(p_extra) <> 'array' or jsonb_array_length(p_extra) > 40 then
    raise exception using errcode = 'FM002', message = 'Máximo 40 preguntas familiares.';
  end if;
  for q in select * from jsonb_array_elements(p_extra) loop
    if q->>'type' is distinct from 'choice' or coalesce(q->>'prompt', '') = '' or coalesce(q->>'answer', '') = ''
      or jsonb_typeof(q->'options') is distinct from 'array' or not (q->'options') ? (q->>'answer') then
      raise exception using errcode = 'FM002', message = 'Revisa las preguntas familiares.';
    end if;
  end loop;
  select data || p_extra into list from familia.bank where id = 1;
  if list is null then raise exception using errcode = 'FM002', message = 'No hay preguntas cargadas.'; end if;
  -- Se revuelven las opciones de cada pregunta.
  select jsonb_agg(case when e.item->>'type' = 'choice'
      then jsonb_set(e.item, '{options}', (select jsonb_agg(o order by random()) from jsonb_array_elements(e.item->'options') o))
      else e.item end order by e.i)
  into list from jsonb_array_elements(list) with ordinality as e(item, i);
  insert into familia.games(title, questions) values (left(coalesce(nullif(trim(p_title), ''), 'Maratón familiar'), 80), list) returning * into g;
  return jsonb_build_object('id', g.id, 'host', g.host, 'screen', g.screen);
end
$$;

create function public.fm_games(p_setup uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform familia.check_setup(p_setup);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'host', host, 'screen', screen, 'phase', phase) order by created desc), '[]')
          from familia.games);
end
$$;

create function public.fm_join(p_game uuid, p_code uuid, p_name text, p_emoji text, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g familia.games; t familia.teams;
begin
  select * into g from familia.games where id = p_game and code = p_code for update;
  if not found then raise exception using errcode = 'FM003', message = 'Enlace inválido.'; end if;
  select * into t from familia.teams where game = p_game and request = p_request;
  if not found then
    if g.phase = 'finished' then raise exception using errcode = 'FM004', message = 'El juego ya terminó.'; end if;
    if char_length(trim(coalesce(p_name, ''))) not between 1 and 24 then
      raise exception using errcode = 'FM002', message = 'Escribe un nombre de 1 a 24 letras.';
    end if;
    if (select count(*) from familia.teams where game = p_game) >= 8 then
      raise exception using errcode = 'FM004', message = 'Ya hay 8 equipos.';
    end if;
    insert into familia.teams(game, name, emoji, request) values (p_game, trim(p_name), left(p_emoji, 8), p_request) returning * into t;
  end if;
  return jsonb_build_object('token', t.token);
end
$$;

create function public.fm_action(p_game uuid, p_token uuid, p_action text default 'state', p_value text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g familia.games; t familia.teams; role text; q jsonb; total int; done boolean; shown jsonb; view jsonb;
begin
  -- El bloqueo de la fila solo hace falta cuando se modifica algo.
  if p_action = 'state' then select * into g from familia.games where id = p_game;
  else select * into g from familia.games where id = p_game for update; end if;
  if g.id is null then raise exception using errcode = 'FM003', message = 'Juego inexistente.'; end if;
  select * into t from familia.teams where game = p_game and token = p_token;
  role := case when p_token = g.host then 'host' when p_token = g.screen then 'screen' when t.id is not null then 'team' end;
  if role is null then raise exception using errcode = 'FM003', message = 'Acceso inválido.'; end if;
  if role = 'team' then update familia.teams set seen = now() where id = t.id; end if;
  total := jsonb_array_length(g.questions);
  q := g.questions->g.pos;

  if p_action = 'answer' and role = 'team' then
    if g.phase <> 'question' or p_value is null or split_part(p_value, '|', 1) <> g.pos || '.' || g.turn then
      raise exception using errcode = 'FM005', message = 'Esa pregunta ya se cerró.';
    end if;
    p_value := left(trim(substr(p_value, strpos(p_value, '|') + 1)), 60);
    if p_value = '' or (q->>'type' = 'choice' and not (q->'options') ? p_value) then
      raise exception using errcode = 'FM002', message = 'Respuesta no válida.';
    end if;
    insert into familia.answers(game, pos, turn, team, value) values (p_game, g.pos, g.turn, t.id, p_value)
    on conflict do nothing;
  elsif p_action <> 'state' then
    if role <> 'host' then raise exception using errcode = 'FM003', message = 'Solo el conductor.'; end if;
    -- Las acciones de avance llevan "pos.turno.fase" para ignorar toques repetidos.
    if p_action in ('start', 'reveal', 'next', 'again', 'show_all') and p_value is distinct from g.pos || '.' || g.turn || '.' || g.phase then
      null;
    elsif p_action = 'start' and g.phase = 'lobby' then g.phase := 'question';
    elsif p_action = 'reveal' and g.phase = 'question' then
      perform familia.score(p_game); g.phase := 'reveal';
    elsif p_action = 'show_all' and g.phase = 'reveal' then g.show_all := true;
    elsif p_action = 'again' and g.phase = 'reveal' and q->>'type' = 'feud' and not g.show_all then
      g.turn := g.turn + 1; g.phase := 'question';
    elsif p_action = 'next' and g.phase in ('question', 'reveal') then
      if g.pos + 1 >= total then g.phase := 'finished';
      else g.pos := g.pos + 1; g.turn := 1; g.phase := 'question'; g.show_all := false; end if;
    elsif p_action = 'jump' and p_value::int between 0 and total - 1 then
      delete from familia.answers where game = p_game and pos = p_value::int;
      g.pos := p_value::int; g.turn := 1; g.phase := 'question'; g.show_all := false;
    elsif p_action = 'finish' then g.phase := 'finished';
    elsif p_action = 'assign' and g.phase = 'reveal' and q->>'type' = 'feud' then
      -- "equipo:fila" corrige una respuesta que el sistema no reconoció; fila -1 la anula.
      update familia.answers set match = nullif(split_part(p_value, ':', 2)::int, -1),
        correct = split_part(p_value, ':', 2)::int >= 0,
        points = coalesce((q->'answers'->(nullif(split_part(p_value, ':', 2)::int, -1))->>'p')::int, 0)
      where game = p_game and pos = g.pos and turn = g.turn and team = split_part(p_value, ':', 1)::uuid;
    elsif p_action = 'adjust' then
      update familia.teams set bonus = bonus + split_part(p_value, ':', 2)::int
      where game = p_game and id = split_part(p_value, ':', 1)::uuid;
    elsif p_action = 'remove' then delete from familia.teams where game = p_game and id = p_value::uuid;
    end if;
    update familia.games set phase = g.phase, pos = g.pos, turn = g.turn, show_all = g.show_all where id = p_game;
  end if;

  -- Cuando todos contestan, se revela solo.
  if p_action = 'answer' then
    select not exists (select 1 from familia.teams x where x.game = p_game and not exists (
      select 1 from familia.answers a where a.game = p_game and a.pos = g.pos and a.turn = g.turn and a.team = x.id)) into done;
    if done then
      perform familia.score(p_game);
      update familia.games set phase = 'reveal' where id = p_game;
      g.phase := 'reveal';
    end if;
  end if;

  q := g.questions->g.pos;
  if g.phase in ('question', 'reveal') then
    view := jsonb_build_object('type', q->>'type', 'round', q->>'round', 'prompt', q->>'prompt', 'options', q->'options');
    if q->>'type' = 'choice' then
      if g.phase = 'reveal' or role = 'host' then view := view || jsonb_build_object('answer', q->>'answer', 'fact', q->>'fact'); end if;
    else
      -- Tablero: solo se envían las filas ya descubiertas (todas al conductor).
      select jsonb_agg(case when role = 'host' or g.show_all or exists (
          select 1 from familia.answers a where a.game = p_game and a.pos = g.pos and a.match = e.i - 1
            and (a.turn < g.turn or g.phase = 'reveal'))
        then jsonb_build_object('t', e.item->>'t', 'p', (e.item->>'p')::int) else null end order by e.i)
      into shown from jsonb_array_elements(q->'answers') with ordinality as e(item, i);
      view := view || jsonb_build_object('board', shown);
    end if;
  end if;

  return jsonb_build_object(
    'role', role, 'title', g.title, 'phase', g.phase, 'pos', g.pos, 'turn', g.turn, 'total', total,
    'showAll', g.show_all, 'me', t.id, 'question', view,
    'code', case when role in ('host', 'screen') then g.code end,
    'rounds', case when role = 'host' then (select jsonb_agg(jsonb_build_object('pos', i - 1, 'round', item->>'round') order by i)
        from (select item, i, lag(item->>'round') over (order by i) as prev
              from jsonb_array_elements(g.questions) with ordinality as e(item, i)) r where prev is distinct from item->>'round') end,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', x.id, 'name', x.name, 'emoji', x.emoji,
        'online', x.seen > now() - interval '20 seconds',
        'score', x.bonus + coalesce((select sum(points) from familia.answers a where a.team = x.id), 0),
        'answered', a.team is not null,
        'value', case when g.phase = 'reveal' or x.id = t.id then a.value end,
        'correct', case when g.phase = 'reveal' then a.correct end,
        'points', case when g.phase = 'reveal' then a.points end,
        'match', case when g.phase = 'reveal' then a.match end) order by x.joined), '[]')
      from familia.teams x
      left join familia.answers a on a.game = p_game and a.pos = g.pos and a.turn = g.turn and a.team = x.id
      where x.game = p_game));
end
$$;

revoke execute on all functions in schema familia from public;
revoke execute on function public.fm_create(uuid, text, jsonb), public.fm_games(uuid),
  public.fm_join(uuid, uuid, text, text, uuid), public.fm_action(uuid, uuid, text, text) from public;
grant execute on function public.fm_create(uuid, text, jsonb), public.fm_games(uuid),
  public.fm_join(uuid, uuid, text, text, uuid), public.fm_action(uuid, uuid, text, text) to anon, authenticated;
