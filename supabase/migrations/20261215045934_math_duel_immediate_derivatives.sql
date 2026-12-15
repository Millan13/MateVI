set local lock_timeout = '3s';

-- Math Duel: tema «Derivadas inmediatas» de 6.º de preparatoria.
-- Monomios y sumas de monomios derivados por fórmula, sin límites por definición
-- ni reglas del producto o de la cadena (esas siguen en el tema «derivada»).
-- Cambio aditivo: el generador original se conserva con otro nombre y la función pública
-- school_topic_variants() le suma las familias nuevas.

alter function math_duel.school_topic_variants() rename to school_topic_variants_base;

create function math_duel.school_topic_variants()
returns table (
  topic text, subtopic text, seconds integer, prompt text, answer text,
  distractors text[], diagram jsonb
)
language sql stable security invoker set search_path = ''
as $variants$
  select * from math_duel.school_topic_variants_base()
  union all
  -- Familias del tema derivada que solo usan la fórmula de la potencia.
  select 'derivadas_inmediatas', b.subtopic, b.seconds, b.prompt, b.answer, b.distractors, b.diagram
  from math_duel.school_topic_variants_base() as b
  where b.topic = 'derivada' and b.subtopic in ('derivada_en_punto', 'derivada_polinomio', 'pendiente_de_tangente')
  union all
  select 'derivadas_inmediatas', q.subtopic, q.seconds, q.prompt, q.answer, q.distractors, null::jsonb
  from generate_series(2, 10) as a
  cross join generate_series(2, 9) as b
  cross join lateral (select b + 1 as n, b % 3 + 1 as k, b % 4 + 2 as m) as v
  cross join lateral (values
    ('derivada_lineal', 45,
      format($t$\text{Si }f(x)=%sx+%s,\ \text{calcula }f'(x).$t$, a, b), a::text, null::text[]),
    ('derivada_monomio', 50,
      format($t$\text{Deriva }f(x)=%sx^{%s}.$t$, a, v.n),
      format('%sx^{%s}', a * v.n, v.n - 1),
      array[format('%sx^{%s}', a, v.n - 1), format('%sx^{%s}', a * v.n, v.n), format('%sx^{%s}', a * (v.n - 1), v.n - 1)]),
    ('derivada_monomio_en_punto', 60,
      format($t$\text{Si }f(x)=%sx^{3},\ \text{calcula }f'(%s).$t$, a, v.k), (3 * a * v.k * v.k)::text, null::text[]),
    ('derivada_suma_monomios', 70,
      format($t$\text{Deriva }f(x)=%sx^{4}-%sx^{2}+%s.$t$, a, b, a + b),
      format('%sx^{3}-%sx', 4 * a, 2 * b),
      array[format('%sx^{3}-%sx+%s', 4 * a, 2 * b, a + b), format('%sx^{3}-%sx', a, b), format('%sx^{4}-%sx', 4 * a, 2 * b)]),
    -- Retos (90 s o más)
    ('derivada_exponente_negativo', 90,
      format($t$\text{Deriva }f(x)=%sx^{-%s}.$t$, a, v.m),
      format('-%sx^{-%s}', a * v.m, v.m + 1),
      array[format('%sx^{-%s}', a * v.m, v.m + 1), format('-%sx^{-%s}', a * v.m, v.m - 1), format('-%sx^{-%s}', a, v.m + 1)]),
    ('pendiente_tangente_cubica', 95,
      format($t$\begin{gathered} f(x)=%sx^{3}-%sx^{2}\\
        \text{Halla la pendiente de la recta tangente en }x=%s.\end{gathered}$t$, a, b, v.k),
      (3 * a * v.k * v.k - 2 * b * v.k)::text, null::text[])
  ) as q(subtopic, seconds, prompt, answer, distractors);
$variants$;


create or replace function math_duel.build_topic_bank(p_topics jsonb, p_count integer)
returns jsonb
language plpgsql volatile security invoker set search_path = ''
as $bank$
declare
  fourth_topics constant text[] := array[
    'factorizacion','productos_notables','operaciones_polinomios','fracciones_algebraicas',
    'extraccion_raices','lenguaje_algebraico','leyes_exponentes','notacion_cientifica',
    'conjuntos_numericos','propiedades_reales','areas_sombreadas','ecuaciones','inecuaciones'
  ];
  sixth_topics constant text[] := array[
    'evaluacion_funciones','composicion_funciones','dominio_y_rango','clasificacion_grafica',
    'limites_evaluacion','limites_indeterminados','limites_infinito','continuidad',
    'derivadas_inmediatas','derivada','puntos_criticos'
  ];
  selected text[];
  rounds integer;
  bank jsonb;
begin
  if p_count is null or p_count not between 2 and 60 then
    raise exception 'Escribe entre 2 y 60 participantes';
  end if;
  if jsonb_typeof(p_topics) is distinct from 'array' then
    raise exception 'Selecciona al menos un tema';
  end if;

  select array_agg(distinct item) into selected from jsonb_array_elements_text(p_topics) as item;
  if selected is null then raise exception 'Selecciona al menos un tema'; end if;
  if array_position(selected, null) is not null or not selected <@ (fourth_topics || sixth_topics) then
    raise exception 'La selección contiene un tema desconocido';
  end if;

  rounds := p_count - (1 - p_count % 2);
  with variants as materialized (
    select distinct on (topic, prompt) *
    from math_duel.school_topic_variants()
    where topic = any(selected)
    order by topic, prompt, subtopic
  ),
  topics as (
    select topic, bool_or(seconds >= 90) as has_challenge,
      row_number() over (order by random()) as slot
    from variants group by topic
  ),
  schedule as (
    select n, topic,
      row_number() over (
        partition by (n-1)/5 order by has_challenge desc, random()
      ) = 1 and has_challenge and (n-1)/5 < rounds/5 as challenge
    from generate_series(1, rounds) as n
    join topics on topics.slot = (n-1) % cardinality(selected) + 1
  ),
  slots as (
    select *, row_number() over (partition by topic, challenge order by n) as position
    from schedule
  ),
  families as (
    select *, row_number() over (
      partition by topic, subtopic, seconds >= 90 order by random()
    ) as family_position
    from variants
  ),
  questions as (
    select *, row_number() over (
      partition by topic, seconds >= 90 order by family_position, random()
    ) as position
    from families
  )
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'question_id', format('escolar_%s_%s', q.subtopic, md5(q.prompt)),
    'version', 1,
    'grade', case when q.topic = any(fourth_topics) then 4 else 6 end,
    'topic', q.topic,
    'subtopic', q.subtopic,
    'difficulty', case when slot.challenge then 'reto' else 'base' end,
    'skills', jsonb_build_array(q.subtopic),
    'type', case when q.distractors is null then 'integer' else 'choice' end,
    'prompt', q.prompt,
    'seconds', q.seconds,
    'answer', case when q.distractors is null then to_jsonb(q.answer::integer) else to_jsonb(q.answer) end,
    'options', (
      select jsonb_agg(option order by random())
      from unnest(case when q.distractors is not null then array_prepend(q.answer, q.distractors) end) as option
    ),
    'diagram', q.diagram
  )) order by slot.n) into bank
  from slots as slot
  join questions as q on q.topic = slot.topic
    and (q.seconds >= 90) = slot.challenge and q.position = slot.position;

  if coalesce(jsonb_array_length(bank), 0) <> rounds then
    raise exception 'El banco no tiene suficientes reactivos para estos temas';
  end if;
  return bank;
end
$bank$;

revoke execute on function math_duel.school_topic_variants_base() from public, anon, authenticated;
revoke execute on function math_duel.school_topic_variants() from public, anon, authenticated;
revoke execute on function math_duel.build_topic_bank(jsonb, integer) from public, anon, authenticated;
