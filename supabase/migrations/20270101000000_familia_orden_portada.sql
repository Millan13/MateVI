-- Pregunta de orden (se escriben los nombres) y mensaje de portada guardado fuera del repositorio.
alter table familia.bank add column if not exists welcome jsonb;

-- Puntos del turno actual; el +5 al más rápido aplica en opción múltiple y en orden.
create or replace function familia.apply_points(p_game uuid) returns void language plpgsql set search_path = '' as $$
declare g familia.games; q jsonb;
begin
  select * into g from familia.games where id = p_game;
  q := g.questions->g.pos;
  update familia.answers a set points = case
      when not a.correct then 0
      when q->>'type' in ('choice', 'order') then 100
      when exists (select 1 from familia.answers b where b.game = a.game and b.pos = a.pos and b.turn < a.turn
                   and b.team = a.team and b.match = a.match) then 0
      else (q->'answers'->a.match->>'p')::int end
  where a.game = p_game and a.pos = g.pos and a.turn = g.turn;
  update familia.answers set points = points + 5
  where q->>'type' in ('choice', 'order') and game = p_game and pos = g.pos and turn = g.turn and team = (
    select team from familia.answers where game = p_game and pos = g.pos and turn = g.turn and points > 0 order by at limit 1);
end
$$;

create or replace function familia.score(p_game uuid) returns void language plpgsql set search_path = '' as $$
declare g familia.games; q jsonb;
begin
  select * into g from familia.games where id = p_game;
  q := g.questions->g.pos;
  if q->>'type' = 'choice' then
    update familia.answers set correct = (value = q->>'answer') where game = p_game and pos = g.pos and turn = g.turn;
  elsif q->>'type' = 'order' then
    update familia.answers set correct = familia.norm(value) ~ (q->>'pattern'),
      match = case when familia.norm(value) ~ (q->>'pattern') then 0 end
    where game = p_game and pos = g.pos and turn = g.turn;
  else
    update familia.answers set match = familia.feud_match(q, value), correct = familia.feud_match(q, value) is not null
    where game = p_game and pos = g.pos and turn = g.turn;
  end if;
  perform familia.apply_points(p_game);
end
$$;

do $do$
declare def text; new text;
begin
  def := pg_get_functiondef('public.fm_action(uuid,uuid,text,text)'::regprocedure);
  new := replace(def, 'when role = ''host'' or g.show_all or exists (',
    'when role = ''host'' or g.show_all or (q->>''type'' = ''order'' and g.phase = ''reveal'') or exists (');
  if new = def then raise exception 'fm_action: tablero sin cambios'; end if;
  def := new;
  new := replace(def, '''role'', role, ''title'', g.title,',
    '''welcome'', case when g.phase = ''lobby'' and role <> ''team'' then (select welcome from familia.bank where id = 1) end,
    ''role'', role, ''title'', g.title,');
  if new = def then raise exception 'fm_action: portada sin cambios'; end if;
  execute new;
end
$do$;
