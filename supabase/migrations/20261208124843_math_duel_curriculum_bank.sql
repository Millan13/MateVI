-- Las preguntas se generan en el servidor y quedan en el banco privado del torneo.
create function public.md_create_curriculum(p_setup uuid, p_title text, p_names text[])
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $body$
  with topics(position, topic, subject) as (
    values
      (1, 'limites', 'calculo'),
      (2, 'recta_tangente', 'calculo'),
      (3, 'trigonometria', 'matematicas'),
      (4, 'continuidad', 'calculo'),
      (5, 'regresion', 'estadistica'),
      (6, 'estadistica_descriptiva', 'estadistica'),
      (7, 'algebra', 'matematicas'),
      (8, 'probabilidad', 'estadistica')
  ), templates as (
    select exercise.*
    from generate_series(2, 12) as a
    cross join generate_series(2, 9) as b
    cross join lateral (values
      ('limites', 'factorizacion', 'media', 'integer', 60,
        format($tex$\lim_{x\to %s}\frac{x^2-%s}{x-%s}$tex$, a, a*a, a), (2*a)::text, null::text[]),
      ('limites', 'sustitucion', 'basica', 'integer', 45,
        format($tex$\lim_{x\to %s}(x^2+%s)$tex$, a, b), (a*a+b)::text, null),
      ('limites', 'epsilon_delta', 'media', 'integer', 75,
        format($tex$\begin{gathered}
          \text{Para } f(x)=%sx,\quad x\to 1\\
          \text{Si } \varepsilon=%s,\ \text{¿cuál es el mayor } \delta \text{ válido?}
        \end{gathered}$tex$, a, a*b), b::text, null),
      ('limites', 'racionalizacion', 'media', 'choice', 75,
        format($tex$\lim_{x\to %s}\frac{\sqrt{x+%s}-%s}{x-(%s)}$tex$, a*a-b, b, a, a*a-b),
        format($tex$\frac{1}{%s}$tex$, 2*a),
        array[format($tex$\frac{1}{%s}$tex$, 2*a), format($tex$\frac{1}{%s}$tex$, a),
              format($tex$\frac{1}{%s}$tex$, 2*a+1), format($tex$\frac{1}{%s}$tex$, 2*a+2)]),

      ('recta_tangente', 'pendiente_cuadratica', 'basica', 'integer', 45,
        format($tex$\begin{gathered}\text{Pendiente de la tangente}\\
          f(x)=x^2,\quad x=%s\end{gathered}$tex$, a-6), (2*(a-6))::text, null),
      ('recta_tangente', 'derivada_cubica', 'media', 'integer', 60,
        format($tex$\begin{gathered}\text{Pendiente de la tangente}\\
          f(x)=x^3-2x,\quad x=%s\end{gathered}$tex$, a-6), (3*(a-6)*(a-6)-2)::text, null),
      ('recta_tangente', 'intercepto', 'media', 'choice', 75,
        format($tex$\begin{gathered}
          \text{Halla la ordenada al origen de la tangente}\\f(x)=x^2,\quad x=%s
        \end{gathered}$tex$, a), (-a*a)::text, array[(-a*a)::text, (a*a)::text, (2*a+1)::text, '0']),

      ('trigonometria', 'radianes_a_grados', 'basica', 'integer', 45,
        format($tex$\begin{gathered}\text{Convierte a grados}\\\frac{%s\pi}{12}\end{gathered}$tex$, a+b),
        (15*(a+b))::text, null),

      ('continuidad', 'removible', 'media', 'choice', 60,
        format($tex$\begin{gathered}
          \lim_{x\to0^-} f(x)=%s,\quad \lim_{x\to0^+} f(x)=%s\\
          f(0)=%s\\
          \text{¿Qué ocurre en }x=0?
        \end{gathered}$tex$, a, a, a+b), $tex$\text{Discontinuidad removible}$tex$,
        array[$tex$\text{Discontinuidad removible}$tex$, $tex$\text{Discontinuidad de salto}$tex$,
              $tex$\text{Discontinuidad infinita}$tex$, $tex$\text{Es continua}$tex$]),
      ('continuidad', 'salto', 'media', 'choice', 60,
        format($tex$\begin{gathered}
          \lim_{x\to0^-} f(x)=%s,\quad \lim_{x\to0^+} f(x)=%s\\
          f(0)=%s\\
          \text{¿Qué ocurre en }x=0?
        \end{gathered}$tex$, a, a+b, a), $tex$\text{Discontinuidad de salto}$tex$,
        array[$tex$\text{Discontinuidad removible}$tex$, $tex$\text{Discontinuidad de salto}$tex$,
              $tex$\text{Discontinuidad infinita}$tex$, $tex$\text{Es continua}$tex$]),
      ('continuidad', 'valor_en_un_punto', 'basica', 'integer', 60,
        format($tex$\begin{gathered}
          f(x)=\begin{cases}
            %sx+%s & x<0\\
            k & x=0\\
            %sx+%s & x>0
          \end{cases}\\
          \text{¿Qué valor de } k \text{ hace continua a } f?
        \end{gathered}$tex$, a, b, a+b, b), b::text, null),

      ('regresion', 'prediccion', 'basica', 'integer', 45,
        format($tex$\begin{gathered}
          \text{Modelo de afluencia simulada}\\
          \hat y=%s+%sx\\
          \text{¿Cuántas visitas predice si }x=3?
        \end{gathered}$tex$, 10*a, b), (10*a+3*b)::text, null),
      ('regresion', 'pendiente', 'media', 'integer', 60,
        format($tex$\begin{gathered}
          \text{Halla la pendiente de la recta ajustada}\\
          (1,%s),\ (2,%s),\ (3,%s)
        \end{gathered}$tex$, a+b, a+2*b, a+3*b), b::text, null),
      ('regresion', 'correlacion', 'basica', 'choice', 45,
        format($tex$\begin{gathered}
          (1,%s),\ (2,%s),\ (3,%s)\\
          \text{¿Cuál es la correlación de Pearson?}
        \end{gathered}$tex$, a+3*b, a+2*b, a+b), '-1',
        array['-1', '1', '0', $tex$\text{Indefinida}$tex$]),

      ('estadistica_descriptiva', 'media', 'basica', 'integer', 45,
        format($tex$\begin{gathered}
          \text{Minutos de tres episodios ficticios}\\
          %s,\ %s,\ %s\\
          \text{Calcula la media}
        \end{gathered}$tex$, 20+a-b, 20+a+b, 20+a), (20+a)::text, null),
      ('estadistica_descriptiva', 'mediana', 'basica', 'integer', 45,
        format($tex$\begin{gathered}
          \text{Visitas simuladas en cinco periodos}\\
          %s,\ %s,\ %s,\ %s,\ %s\\
          \text{Calcula la mediana}
        \end{gathered}$tex$, a+2*b, a, a+3*b, a+b, a+4*b), (a+2*b)::text, null),
      ('estadistica_descriptiva', 'rango', 'basica', 'integer', 45,
        format($tex$\begin{gathered}
          \text{Visitas simuladas en cuatro periodos}\\
          %s,\ %s,\ %s,\ %s\\
          \text{Calcula el rango}
        \end{gathered}$tex$, a+b, a+3*b, a, a+2*b), (3*b)::text, null),

      ('algebra', 'ecuacion_lineal', 'basica', 'integer', 45,
        format($tex$\begin{gathered}\text{Despeja } x\\%sx+%s=%s\end{gathered}$tex$, a, b, a*(b-5)+b),
        (b-5)::text, null),
      ('algebra', 'orden_de_operaciones', 'basica', 'choice', 45,
        format($tex$%s - 2\cdot(%s-5)$tex$, a, b), (a-2*(b-5))::text, null),

      ('probabilidad', 'evento_simple', 'basica', 'choice', 60,
        format($tex$\begin{gathered}
          \text{Una bolsa tiene }%s\text{ fichas rojas y }%s\text{ azules}\\
          \text{¿Probabilidad de sacar una roja al azar?}
        \end{gathered}$tex$, a, b),
        format($tex$\frac{%s}{%s}$tex$, a, a+b),
        array[format($tex$\frac{%s}{%s}$tex$, a, a+b), format($tex$\frac{%s}{%s}$tex$, a-1, a+b),
              format($tex$\frac{%s}{%s}$tex$, a+1, a+b), format($tex$\frac{%s}{%s}$tex$, a+2, a+b)]),
      ('probabilidad', 'complemento', 'basica', 'choice', 60,
        format($tex$\begin{gathered}
          \text{Si } P(A)=\frac{%s}{%s},\\
          \text{¿cuál es la probabilidad de que no ocurra } A?
        \end{gathered}$tex$, a, a+b),
        format($tex$\frac{%s}{%s}$tex$, b, a+b),
        array[format($tex$\frac{%s}{%s}$tex$, b, a+b), format($tex$\frac{%s}{%s}$tex$, b-1, a+b),
              format($tex$\frac{%s}{%s}$tex$, b+1, a+b), format($tex$\frac{%s}{%s}$tex$, b+2, a+b)])
    ) as exercise(topic, subtopic, difficulty, kind, seconds, prompt, answer, options)
    union all
    select 'trigonometria', ratio.name, 'media', 'choice', 60,
      format($tex$\%s(%s^\circ)$tex$, ratio.name, angle.degrees), ratio.answer,
      array_prepend(ratio.answer, distractors.options)
    from (values
      (0, '0', '1'),
      (30, $tex$\frac12$tex$, $tex$\frac{\sqrt3}{2}$tex$),
      (45, $tex$\frac{\sqrt2}{2}$tex$, $tex$\frac{\sqrt2}{2}$tex$),
      (60, $tex$\frac{\sqrt3}{2}$tex$, $tex$\frac12$tex$),
      (90, '1', '0'),
      (120, $tex$\frac{\sqrt3}{2}$tex$, $tex$-\frac12$tex$),
      (150, $tex$\frac12$tex$, $tex$-\frac{\sqrt3}{2}$tex$),
      (180, '0', '-1'),
      (210, $tex$-\frac12$tex$, $tex$-\frac{\sqrt3}{2}$tex$),
      (225, $tex$-\frac{\sqrt2}{2}$tex$, $tex$-\frac{\sqrt2}{2}$tex$),
      (240, $tex$-\frac{\sqrt3}{2}$tex$, $tex$-\frac12$tex$),
      (270, '-1', '0'),
      (300, $tex$-\frac{\sqrt3}{2}$tex$, $tex$\frac12$tex$),
      (330, $tex$-\frac12$tex$, $tex$\frac{\sqrt3}{2}$tex$)
    ) as angle(degrees, sine, cosine)
    cross join lateral (values ('sin', angle.sine), ('cos', angle.cosine)) as ratio(name, answer)
    cross join lateral (
      select array(
        select candidate from unnest(array[
          '0', '1', '-1', $tex$\frac12$tex$, $tex$-\frac12$tex$,
          $tex$\frac{\sqrt2}{2}$tex$, $tex$-\frac{\sqrt2}{2}$tex$,
          $tex$\frac{\sqrt3}{2}$tex$, $tex$-\frac{\sqrt3}{2}$tex$
        ]) as candidate where candidate <> ratio.answer order by random() limit 3
      ) as options
    ) as distractors
  ), unique_prompts as (
    select distinct on (topic, subtopic, prompt) * from templates
    order by topic, subtopic, prompt
  ), family_draws as (
    select *, row_number() over (partition by topic, subtopic order by random()) as family_draw
    from unique_prompts
  ), topic_draws as (
    select *, row_number() over (partition by topic order by family_draw, random()) as topic_draw
    from family_draws
  ), selected as (
    select topic_draws.*, topics.position, topics.subject
    from topic_draws join topics using (topic)
    order by topic_draw, position
    limit case
      when cardinality(p_names) between 2 and 60
      then cardinality(p_names) - (1 - cardinality(p_names) % 2)
      else 0
    end
  ), questions as (
    select position, topic_draw, jsonb_strip_nulls(jsonb_build_object(
      'question_id', format('curriculum_%s_%s', subtopic, md5(prompt)),
      'version', 1,
      'subject', subject,
      'topic', topic,
      'subtopic', subtopic,
      'difficulty', difficulty,
      'skills', jsonb_build_array(subtopic),
      'type', kind,
      'prompt', prompt,
      'seconds', seconds,
      'answer', case when kind='integer' then to_jsonb(answer::integer) else to_jsonb(answer) end,
      'options', case when kind='choice' then (
        select jsonb_agg(candidate order by random())
        from unnest(coalesce(options, array[
          (answer::integer-2)::text, (answer::integer-1)::text, answer, (answer::integer+1)::text
        ])) as candidate
      ) end
    )) as question
    from selected
  )
  select public.md_create_secure(
    p_setup, p_title, p_names,
    coalesce(jsonb_agg(question order by topic_draw, position), '[]'::jsonb)
  )
  from questions;
$body$;

revoke execute on function public.md_create_curriculum(uuid, text, text[]) from public;
grant execute on function public.md_create_curriculum(uuid, text, text[]) to anon, authenticated, service_role;
