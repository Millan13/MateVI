-- Banco básico de álgebra y cálculo. Las soluciones viven en el banco privado del torneo.
create function public.md_create_algebra_calculus(p_setup uuid, p_title text, p_names text[])
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $body$
  with topics(position, topic, subject) as (
    values (1, 'algebra', 'matematicas'), (2, 'dominio', 'matematicas'),
      (3, 'rango', 'matematicas'), (4, 'limites', 'calculo'), (5, 'derivadas', 'calculo')
  ), templates as (
    select exercise.*
    from generate_series(2, 9) as a
    cross join generate_series(2, 8) as b
    cross join lateral (values
      ('algebra', 'suma_fracciones', 60,
        format($tex$\frac{%s}{x+1}+\frac{%s}{x+1}\qquad (x\ne-1)$tex$, a, b),
        format($tex$\frac{%s}{x+1}$tex$, a+b),
        array[format($tex$\frac{%s}{x+1}$tex$, a+b), format($tex$\frac{%s}{2x+2}$tex$, a+b),
          format($tex$\frac{%s}{x+1}$tex$, a-b), format($tex$\frac{%s}{x+2}$tex$, a+b)]),
      ('algebra', 'resta_fracciones', 60,
        format($tex$\frac{1}{x}-\frac{1}{x+%s}\qquad (x\ne0,-%s)$tex$, a, a),
        format($tex$\frac{%s}{x(x+%s)}$tex$, a, a),
        array[format($tex$\frac{%s}{x(x+%s)}$tex$, a, a), format($tex$-\frac{%s}{x(x+%s)}$tex$, a, a),
          format($tex$\frac{1}{x(x+%s)}$tex$, a), '0']),
      ('algebra', 'producto_fracciones', 60,
        format($tex$\frac{%sx}{x+%s}\cdot\frac{x+%s}{3}\qquad (x\ne-%s)$tex$, a, b, b, b),
        format($tex$\frac{%sx}{3}$tex$, a),
        array[format($tex$\frac{%sx}{3}$tex$, a), format($tex$\frac{%s}{3x}$tex$, a),
          format($tex$%sx$tex$, 3*a), format($tex$\frac{%sx}{3(x+%s)}$tex$, a, b)]),
      ('algebra', 'division_fracciones', 60,
        format($tex$\frac{x+%s}{%s}\div\frac{x+%s}{x+%s}\qquad (x\ne-%s,-%s)$tex$, a, b, a, a+1, a, a+1),
        format($tex$\frac{x+%s}{%s}$tex$, a+1, b),
        array[format($tex$\frac{x+%s}{%s}$tex$, a+1, b), format($tex$%s(x+%s)$tex$, b, a+1),
          format($tex$\frac{%s}{x+%s}$tex$, b, a+1), format($tex$\frac{1}{%s}$tex$, b)]),
      ('algebra', 'simplificacion_factorizacion', 60,
        format($tex$\begin{gathered}\text{Simplifica por factorización}\\
          \frac{x^2-%s}{x-%s},\quad x\ne%s\end{gathered}$tex$, a*a, a, a),
        format('x+%s', a), array[format('x+%s', a), format('x-%s', a), 'x', format('%sx', a)]),
      ('algebra', 'cuadrado_binomio', 45,
        format($tex$\begin{gathered}\text{Desarrolla}\\(x+%s)^2\end{gathered}$tex$, a),
        format('x^2+%sx+%s', 2*a, a*a),
        array[format('x^2+%sx+%s', 2*a, a*a), format('x^2+%sx+%s', a, a*a),
          format('x^2+%s', a*a), format('x^2-%sx+%s', 2*a, a*a)]),
      ('algebra', 'binomios_conjugados', 45,
        format($tex$\begin{gathered}\text{Desarrolla}\\(x+%s)(x-%s)\end{gathered}$tex$, a, a),
        format('x^2-%s', a*a),
        array[format('x^2-%s', a*a), format('x^2+%s', a*a),
          format('x^2-%sx+%s', 2*a, a*a), format('x^2+%sx+%s', 2*a, a*a)]),

      ('dominio', 'dominio_radical', 45,
        format($tex$\begin{gathered}\text{Halla el dominio}\\ f(x)=\sqrt{x-%s}\end{gathered}$tex$, a),
        format($tex$[%s,\infty)$tex$, a),
        array[format($tex$[%s,\infty)$tex$, a), format($tex$(%s,\infty)$tex$, a),
          format($tex$(-\infty,%s]$tex$, a), $tex$\mathbb{R}$tex$]),
      ('dominio', 'dominio_racional', 45,
        format($tex$\begin{gathered}\text{Halla el dominio}\\ f(x)=\frac{%s}{x+%s}\end{gathered}$tex$, b, a),
        format($tex$\mathbb{R}\setminus\{-%s\}$tex$, a),
        array[format($tex$\mathbb{R}\setminus\{-%s\}$tex$, a), format($tex$\mathbb{R}\setminus\{%s\}$tex$, a),
          $tex$\mathbb{R}$tex$, format($tex$(-%s,\infty)$tex$, a)]),
      ('dominio', 'dominio_polinomio', 45,
        format($tex$\begin{gathered}\text{Halla el dominio}\\ f(x)=x^2+%sx-%s\end{gathered}$tex$, a, b),
        $tex$\mathbb{R}$tex$,
        array[$tex$\mathbb{R}$tex$, '[-1,1]', $tex$[0,\infty)$tex$, $tex$\mathbb{R}\setminus\{0\}$tex$]),

      ('rango', 'rango_parabola_minimo', 45,
        format($tex$\begin{gathered}\text{Halla el rango}\\ f(x)=x^2+%s\end{gathered}$tex$, a),
        format($tex$[%s,\infty)$tex$, a),
        array[format($tex$[%s,\infty)$tex$, a), format($tex$(%s,\infty)$tex$, a),
          format($tex$(-\infty,%s]$tex$, a), $tex$\mathbb{R}$tex$]),
      ('rango', 'rango_parabola_maximo', 45,
        format($tex$\begin{gathered}\text{Halla el rango}\\ f(x)=%s-x^2\end{gathered}$tex$, a),
        format($tex$(-\infty,%s]$tex$, a),
        array[format($tex$(-\infty,%s]$tex$, a), format($tex$(-\infty,%s)$tex$, a),
          format($tex$[%s,\infty)$tex$, a), $tex$\mathbb{R}$tex$]),
      ('rango', 'rango_radical', 45,
        format($tex$\begin{gathered}\text{Halla el rango}\\ f(x)=\sqrt{x+%s}+%s\end{gathered}$tex$, a, b),
        format($tex$[%s,\infty)$tex$, b),
        array[format($tex$[%s,\infty)$tex$, b), format($tex$(%s,\infty)$tex$, b),
          $tex$[0,\infty)$tex$, format($tex$(-\infty,%s]$tex$, b)]),

      ('limites', 'limite_directo', 45,
        format($tex$\lim_{x\to%s}(%sx-1)$tex$, a, b), (a*b-1)::text, null),
      ('limites', 'limite_factorizacion', 60,
        format($tex$\lim_{x\to%s}\frac{x^2-%s}{x-%s}$tex$, a, a*a, a), (2*a)::text, null),
      ('limites', 'limite_factor_comun', 60,
        format($tex$\lim_{x\to0}\frac{x^2+%sx}{x}$tex$, a), a::text, null),
      ('limites', 'limite_lateral', 45,
        format($tex$\lim_{x\to%s^{%s}}\frac{|x-%s|}{x-%s}$tex$, a,
          case when b%2=0 then '+' else '-' end, a, a),
        case when b%2=0 then '1' else '-1' end, null),

      ('derivadas', 'derivada_en_punto', 45,
        format($tex$\begin{gathered}
          \text{Calcula } f^{\prime}(%s)\\ f(x)=x^2+%sx
        \end{gathered}$tex$, a, b), (2*a+b)::text, null),
      ('derivadas', 'derivada_polinomio', 45,
        format($tex$\begin{gathered}\text{Deriva}\\ f(x)=%sx^3+%sx\end{gathered}$tex$, a, b),
        format('%sx^2+%s', 3*a, b),
        array[format('%sx^2+%s', 3*a, b), format('%sx^2+%s', a, b),
          format('%sx^2+%sx', 3*a, b), format('%sx+%s', 3*a, b)]),
      ('derivadas', 'pendiente_de_tangente', 45,
        format($tex$\begin{gathered}\text{Halla la pendiente de la tangente}\\
          f(x)=x^2+%s,\quad x=%s\end{gathered}$tex$, b, a), (2*a)::text, null),
      ('derivadas', 'derivada_producto_simple', 60,
        format($tex$\begin{gathered}\text{Deriva}\\ f(x)=x(x+%s)\end{gathered}$tex$, a),
        format('2x+%s', a), array[format('2x+%s', a), format('x+%s', a), '2x', format('x^2+%sx', a)])
    ) as exercise(topic, subtopic, seconds, prompt, answer, options)
  ), unique_questions as (
    select distinct on (topic, subtopic, prompt) *
    from templates
    order by topic, subtopic, prompt
  ), family_draws as (
    select *, row_number() over (partition by topic, subtopic order by random()) as family_draw
    from unique_questions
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
      'question_id', format('algebra_calculo_%s_%s', subtopic, md5(prompt)),
      'version', 1,
      'subject', subject,
      'topic', topic,
      'subtopic', subtopic,
      'difficulty', 'basica',
      'skills', jsonb_build_array(subtopic),
      'type', case when options is null then 'integer' else 'choice' end,
      'prompt', prompt,
      'seconds', seconds,
      'answer', case when options is null then to_jsonb(answer::integer) else to_jsonb(answer) end,
      'options', (select jsonb_agg(choice order by random()) from unnest(options) as choice)
    )) as question
    from selected
  )
  select public.md_create_secure(
    p_setup, p_title, p_names,
    coalesce(jsonb_agg(question order by topic_draw, position), '[]'::jsonb)
  )
  from questions;
$body$;

revoke execute on function public.md_create_algebra_calculus(uuid, text, text[]) from public;
grant execute on function public.md_create_algebra_calculus(uuid, text, text[]) to anon, authenticated, service_role;
