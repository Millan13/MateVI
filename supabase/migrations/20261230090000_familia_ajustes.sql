-- Primer acierto: +5 puntos. Cultura general agrupa niños, Brasil y preguntas familiares.

-- Puntos del turno actual a partir de `correct` y `match`; el acierto más rápido suma 5.
create function familia.apply_points(p_game uuid) returns void language plpgsql set search_path = '' as $$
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
  where game = p_game and pos = g.pos and turn = g.turn and team = (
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
  else
    update familia.answers set match = familia.feud_match(q, value), correct = familia.feud_match(q, value) is not null
    where game = p_game and pos = g.pos and turn = g.turn;
  end if;
  perform familia.apply_points(p_game);
end
$$;

revoke execute on function familia.apply_points(uuid) from public;

-- Dos cambios puntuales en las funciones públicas; falla si el texto esperado no está.
do $do$
declare def text; new text;
begin
  def := pg_get_functiondef('public.fm_create(uuid,text,jsonb)'::regprocedure);
  new := replace(def, 'else e.item end order by e.i)', 'else e.item end order by (e.item->>''type'' = ''feud''), e.i)');
  if new = def then raise exception 'fm_create sin cambios'; end if;
  execute new;

  def := pg_get_functiondef('public.fm_action(uuid,uuid,text,text)'::regprocedure);
  new := regexp_replace(def, 'correct = split_part\(p_value, '':'', 2\)::int >= 0,\s+points = coalesce\([^\n]+, 0\)(\s+where [^;]+;)',
    'correct = split_part(p_value, '':'', 2)::int >= 0\1' || chr(10) || '      perform familia.apply_points(p_game);');
  if new = def then raise exception 'fm_action sin cambios'; end if;
  execute new;
end
$do$;

-- Junta las categorías en Cultura general, intercaladas (general, peques, Brasil).
update familia.bank set data = (
  select jsonb_agg(case when k < 3 then jsonb_set(item, '{round}', '"Cultura general"') else item end order by (k = 3), n, k)
  from (select item, k, row_number() over (partition by k order by i) as n
        from (select item, i, case item->>'round' when 'Cultura general' then 0 when 'Ronda de peques' then 1
                when 'Brasil' then 2 else 3 end as k
              from jsonb_array_elements(familia.bank.data) with ordinality as e(item, i)) x) y)
where id = 1;
