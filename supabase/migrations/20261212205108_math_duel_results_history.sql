set local lock_timeout = '3s';

alter table math_duel.setup_secret add column history_id uuid not null default gen_random_uuid() unique;
alter table math_duel.games
  add column teacher_id uuid references math_duel.setup_secret(history_id) on delete set null,
  add column class_group text check (class_group ~ '^[0-9]{4}$'),
  add column finished_at timestamptz;
create index math_duel_games_teacher_idx on math_duel.games(teacher_id);

-- El proyecto tenía una sola clave docente. En una instalación compartida
-- los torneos anteriores conservan su acceso por enlace hasta identificar al dueño.
update math_duel.games
set teacher_id = (select history_id from math_duel.setup_secret limit 1)
where teacher_id is null and (select count(*) from math_duel.setup_secret) = 1;

create function math_duel.finish_history_record()
returns trigger
language plpgsql security invoker set search_path = ''
as $finish$
begin
  new.finished_at := clock_timestamp();
  return new;
end
$finish$;
revoke execute on function math_duel.finish_history_record() from public, anon, authenticated;

create trigger math_duel_finish_history_record
before update of phase on math_duel.games
for each row when (new.phase = 'finished' and old.phase is distinct from new.phase)
execute function math_duel.finish_history_record();

create function math_duel.history_teacher(p_setup uuid)
returns uuid
language plpgsql stable security invoker set search_path = ''
as $teacher$
declare
  owner_id uuid;
begin
  select history_id into owner_id from math_duel.setup_secret where token = p_setup;
  if not found then raise exception 'Clave docente inválida'; end if;
  return owner_id;
end
$teacher$;
revoke execute on function math_duel.history_teacher(uuid) from public, anon, authenticated;

create or replace function public.md_create_secure(p_setup uuid, p_title text, p_names text[], p_bank jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $secure$
declare
  owner_id uuid := math_duel.history_teacher(p_setup);
  created jsonb;
begin
  created := public.md_create(p_title, p_names, p_bank);
  update math_duel.games set teacher_id = owner_id where id = (created->>'id')::uuid;
  return created;
end
$secure$;

create function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb, p_rounds integer, p_group text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $body$
declare
  owner_id uuid := math_duel.history_teacher(p_setup);
  request_key bytea;
  result jsonb;
begin
  if p_request is null then
    raise exception 'Falta el identificador de creación';
  end if;

  request_key := sha256(convert_to(p_setup::text || ':' || p_request::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(encode(request_key, 'hex'), 0));
  select jsonb_build_object('id', id, 'admin', admin) into result
  from math_duel.games where creation_request = request_key;
  if found then return result; end if;

  if p_group is not null and not exists (
    select 1 from math_duel.class_rosters where group_code = p_group
  ) then raise exception 'Grupo de preparatoria desconocido'; end if;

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

  update math_duel.games set creation_request = request_key, planned_rounds = p_rounds,
    teacher_id = owner_id, class_group = p_group
  where id = (result->>'id')::uuid;
  return result;
end
$body$;


revoke execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb, integer, text) from public;
grant execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb, integer, text)
  to anon, authenticated, service_role;

create or replace function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb, p_rounds integer
)
returns jsonb
language sql security invoker set search_path = ''
as $body$
  select public.md_create_tournament(p_setup, p_title, p_names, p_source, p_request, p_bank, p_rounds, null)
$body$;

create function public.md_results_history(p_setup uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $history$
declare
  owner_id uuid := math_duel.history_teacher(p_setup);
  history jsonb;
begin
  with owned as materialized (
    select id, title, class_group, finished_at, rounds, bank
    from math_duel.games where teacher_id = owner_id and phase = 'finished'
  ),
  by_round as materialized (
    select g.id as game, m.round,
      count(*) as opportunities,
      count(a.player) as answered,
      count(*) filter (where a.correct) as correct,
      max(a.received) as last_answer
    from owned as g
    join math_duel.matches as m on m.game = g.id and m.round between 1 and g.rounds
    cross join lateral (values (m.a), (m.b)) as seat(player)
    left join math_duel.answers as a on a.game = m.game and a.round = m.round and a.player = seat.player
    where seat.player is not null
    group by g.id, m.round
  ),
  totals as (
    select game, sum(opportunities) as opportunities, sum(answered) as answered,
      sum(correct) as correct, max(last_answer) as last_answer
    from by_round group by game
  ),
  skills as (
    select r.game,
      nullif(btrim(g.bank->(r.round-1)->>'topic'),'') as topic,
      nullif(btrim(g.bank->(r.round-1)->>'subtopic'),'') as subtopic,
      count(*) as rounds, sum(r.opportunities) as opportunities, sum(r.answered) as answered,
      sum(r.correct) as correct
    from by_round as r join owned as g on g.id = r.game
    group by r.game, 2, 3
  ),
  topics as (
    select game, jsonb_agg(jsonb_build_object(
      'topic', topic, 'subtopic', subtopic, 'rounds', rounds,
      'correct', correct, 'answered', answered, 'opportunities', opportunities
    ) order by topic, subtopic) as breakdown
    from skills group by game
  ),
  games as (
    select g.id, g.title, g.class_group, g.rounds, g.finished_at is not null as exact_date,
      coalesce(g.finished_at, greatest(t.last_answer, (
        select max(s.starts) from math_duel.round_starts as s where s.game = g.id
      ))) as played_at,
      coalesce(t.correct,0) as correct, coalesce(t.answered,0) as answered,
      coalesce(t.opportunities,0) as opportunities, coalesce(b.breakdown,'[]'::jsonb) as skills
    from owned as g left join totals as t on t.game = g.id
    left join topics as b on b.game = g.id
  )
  select coalesce(jsonb_agg(to_jsonb(games) order by played_at desc nulls last, id), '[]'::jsonb)
  into history from games;

  return history;
end
$history$;

create function public.md_results_game(p_setup uuid, p_game uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $history_game$
declare
  owner_id uuid := math_duel.history_teacher(p_setup);
  game_token uuid;
begin
  select admin into game_token from math_duel.games
  where id = p_game and teacher_id = owner_id and phase = 'finished';
  if not found then raise exception 'Torneo finalizado no disponible para esta clave docente'; end if;
  return public.md_tournament_report(p_game, game_token);
end
$history_game$;

revoke execute on function public.md_results_history(uuid) from public;
revoke execute on function public.md_results_game(uuid, uuid) from public;
grant execute on function public.md_results_history(uuid) to anon, authenticated, service_role;
grant execute on function public.md_results_game(uuid, uuid) to anon, authenticated, service_role;
