set local lock_timeout = '3s';

create table math_duel.round_starts (
  game uuid not null references math_duel.games(id) on delete cascade,
  round integer not null check (round > 0),
  starts timestamptz not null,
  primary key (game, round)
);

alter table math_duel.round_starts enable row level security;
revoke all on table math_duel.round_starts from public, anon, authenticated;

create function math_duel.record_round_start()
returns trigger
language plpgsql security invoker set search_path = ''
as $record$
begin
  insert into math_duel.round_starts(game, round, starts)
  values (new.id, new.round, new.starts)
  on conflict (game, round) do nothing;
  return new;
end
$record$;

revoke execute on function math_duel.record_round_start() from public, anon, authenticated;

create trigger math_duel_record_round_start
after update of starts on math_duel.games
for each row when (new.phase = 'running' and old.phase is distinct from new.phase and new.starts is not null)
execute function math_duel.record_round_start();

-- Una ronda que ya estaba en curso conserva un inicio verificable.
insert into math_duel.round_starts(game, round, starts)
select id, round, starts
from math_duel.games
where phase in ('running', 'results') and starts is not null and round > 0
on conflict (game, round) do nothing;

create function public.md_tournament_report(p_game uuid, p_token uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $report$
declare
  tournament record;
  report jsonb;
begin
  select g.phase, g.rounds, g.bank into tournament
  from math_duel.games as g where g.id = p_game and g.admin = p_token;

  if not found then raise exception 'Acceso exclusivo del docente.'; end if;
  if tournament.phase is distinct from 'finished' then
    raise exception 'El reporte estará disponible al finalizar el torneo.';
  end if;

  with scheduled as materialized (
    select m.round, seat.player
    from math_duel.matches as m
    cross join lateral (values (m.a), (m.b)) as seat(player)
    where m.game = p_game and m.round between 1 and tournament.rounds and seat.player is not null
  ),
  questions as materialized (
    select rounds.number, tournament.bank->(rounds.number-1) as item
    from generate_series(1,tournament.rounds) as rounds(number)
  ),
  outcomes as materialized (
    select q.number, s.player, a.correct,
      case when a.received >= timing.starts then extract(epoch from a.received - timing.starts) end as elapsed,
      case
        when a.correct is distinct from false then null
        when q.item->>'type' = 'integer' and trim(a.answer) ~ '^[+-]?[0-9]{1,12}$'
          then (trim(a.answer)::bigint)::text
        when q.item->>'type' = 'choice' and (q.item->'options') ? trim(a.answer)
          then trim(a.answer)
      end as mistake
    from scheduled as s
    join questions as q on q.number = s.round
    left join math_duel.answers as a on a.game = p_game and a.round = s.round and a.player = s.player
    left join math_duel.round_starts as timing on timing.game = p_game and timing.round = s.round
  ),
  round_results as (
    select number, jsonb_agg(jsonb_build_object(
      'player', player, 'correct', correct, 'elapsed', elapsed
    ) order by player) as results
    from outcomes group by number
  ),
  mistakes as (
    select number, mistake, count(*) as responses
    from outcomes where mistake is not null
    group by number, mistake
  )
  select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name, p.id)
      from math_duel.players as p
      where p.game = p_game and exists (select from scheduled where player = p.id)
    ), '[]'::jsonb),
    'rounds', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', q.number,
        'topic', q.item->>'topic',
        'subtopic', q.item->>'subtopic',
        'grade', q.item->>'grade',
        'difficulty', q.item->>'difficulty',
        'seconds', q.item->>'seconds',
        'question', jsonb_build_object('prompt', q.item->>'prompt', 'diagram', q.item->'diagram'),
        'solution', q.item->>'answer',
        'results', r.results,
        'mistakes', coalesce((
          select jsonb_agg(jsonb_build_object('value', m.mistake, 'count', m.responses)
            order by m.responses desc, m.mistake)
          from (
            select mistake, responses from mistakes
            where number = q.number order by responses desc, mistake limit 3
          ) as m
        ), '[]'::jsonb)
      ) order by q.number)
      from questions as q join round_results as r using (number)
    ), '[]'::jsonb)
  ) into report;
  return report;
end
$report$;

revoke execute on function public.md_tournament_report(uuid, uuid) from public;
grant execute on function public.md_tournament_report(uuid, uuid) to anon, authenticated, service_role;
