set local lock_timeout = '3s';

create function math_duel.history_student_slots(p_teacher uuid)
returns table (student_key text, name text, class_group text, game uuid, player uuid)
language sql stable security invoker set search_path = ''
as $slots$
  with owned as (
    select id, rounds, class_group
    from math_duel.games where teacher_id = p_teacher and phase = 'finished'
  ),
  played as (
    select distinct g.id as game, g.class_group, seat.player
    from owned as g
    join math_duel.matches as m on m.game = g.id and m.round between 1 and g.rounds
    cross join lateral (values (m.a), (m.b)) as seat(player)
    where seat.player is not null
  ),
  names as materialized (
    select s.game, s.class_group, s.player, p.name as original,
      normalize(btrim(regexp_replace(p.name, '[[:space:]]+', ' ', 'g'))) as display_name
    from played as s join math_duel.players as p on p.id = s.player and p.game = s.game
  ),
  normalized as materialized (
    select n.*, lower(n.display_name) as name_key from names as n
  ),
  collisions as (
    select distinct class_group, name_key
    from (
      select game, class_group, name_key
      from normalized group by game, class_group, name_key having count(*) > 1
    ) as duplicate_names
  )
  select encode(sha256(convert_to(jsonb_build_array(
    p_teacher, s.class_group, s.name_key,
    case when c.name_key is not null then s.original end
  )::text, 'UTF8')), 'hex'), s.display_name, s.class_group, s.game, s.player
  from normalized as s left join collisions as c
    on c.name_key = s.name_key and c.class_group is not distinct from s.class_group
$slots$;

revoke execute on function math_duel.history_student_slots(uuid) from public, anon, authenticated;

create function public.md_results_students(p_setup uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $directory$
declare
  teacher uuid := math_duel.history_teacher(p_setup);
  directory jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(students) order by name, class_group, student_key), '[]'::jsonb)
  into directory
  from (
    select student_key, min(name) as name, class_group, count(*) as games
    from math_duel.history_student_slots(teacher)
    group by student_key, class_group
  ) as students;
  return directory;
end
$directory$;

create function public.md_results_student(p_setup uuid, p_student text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $record$
declare
  teacher uuid := math_duel.history_teacher(p_setup);
  result jsonb;
begin
  with chosen as materialized (
    select * from math_duel.history_student_slots(teacher) where student_key = p_student
  ),
  games as (
    select g.id, g.title, g.class_group, g.finished_at is not null as exact_date,
      coalesce(g.finished_at, greatest(
        (select max(h.received) from math_duel.answers as h where h.game = g.id),
        (select max(t.starts) from math_duel.round_starts as t where t.game = g.id)
      )) as played_at,
      (
        select jsonb_agg(jsonb_build_object(
          'number', m.round,
          'topic', nullif(btrim(g.bank->(m.round-1)->>'topic'),''),
          'subtopic', nullif(btrim(g.bank->(m.round-1)->>'subtopic'),''),
          'correct', a.correct,
          'elapsed', case when a.received >= timing.starts
            then extract(epoch from a.received - timing.starts) end,
          'points', coalesce(a.points, 0)
        ) order by m.round)
        from math_duel.matches as m
        left join math_duel.answers as a on a.game = m.game and a.round = m.round and a.player = s.player
        left join math_duel.round_starts as timing on timing.game = m.game and timing.round = m.round
        where m.game = g.id and m.round between 1 and g.rounds and (m.a = s.player or m.b = s.player)
      ) as rounds
    from chosen as s join math_duel.games as g on g.id = s.game
  )
  select jsonb_build_object(
    'name', (select min(name) from chosen),
    'class_group', (select max(class_group) from chosen),
    'games', jsonb_agg(to_jsonb(games) order by played_at desc nulls last, id)
  ) into result from games;

  if result->'games' = 'null'::jsonb then
    raise exception 'Historial de alumno no disponible para esta clave docente';
  end if;
  return result;
end
$record$;

revoke execute on function public.md_results_students(uuid) from public;
revoke execute on function public.md_results_student(uuid, text) from public;
grant execute on function public.md_results_students(uuid) to anon, authenticated, service_role;
grant execute on function public.md_results_student(uuid, text) to anon, authenticated, service_role;
