-- El +5 por velocidad aplica solo en preguntas de opción múltiple, no en 100 mexicanos.
create or replace function familia.apply_points(p_game uuid) returns void language plpgsql set search_path = '' as $$
declare g familia.games; q jsonb;
begin
  select * into g from familia.games where id = p_game;
  q := g.questions->g.pos;
  update familia.answers a set points = case
      when not a.correct then 0
      when q->>'type' = 'choice' then 100
      when exists (select 1 from familia.answers b where b.game = a.game and b.pos = a.pos and b.turn < a.turn
                   and b.team = a.team and b.match = a.match) then 0
      else (q->'answers'->a.match->>'p')::int end
  where a.game = p_game and a.pos = g.pos and a.turn = g.turn;
  update familia.answers set points = points + 5
  where q->>'type' = 'choice' and game = p_game and pos = g.pos and turn = g.turn and team = (
    select team from familia.answers where game = p_game and pos = g.pos and turn = g.turn and points > 0 order by at limit 1);
end
$$;
