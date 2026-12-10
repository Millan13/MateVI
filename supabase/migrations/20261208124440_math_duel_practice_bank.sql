-- Genera ejercicios de práctica y reutiliza la autorización docente existente.
create function public.md_create_demo(p_setup uuid, p_title text, p_names text[])
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  with operands as (
    select a, b
    from generate_series(-12, 12) as left_number(a)
    cross join generate_series(1, 12) as right_number(b)
    order by random()
    limit case
      when cardinality(p_names) between 2 and 60
      then cardinality(p_names) - (1 - cardinality(p_names) % 2)
      else 0
    end
  ), exercises as (
    select row_number() over () as position, a, b
    from operands
  ), questions as (
    select position, case when position % 2 = 1 then
      jsonb_build_object(
        'question_id', format('practice_sub_%s_%s', a, b),
        'version', 1,
        'type', 'integer',
        'prompt', format('%s - %s', a, b),
        'answer', a - b,
        'seconds', 45,
        'subject', 'matematicas',
        'topic', 'enteros',
        'subtopic', 'resta'
      )
    else
      jsonb_build_object(
        'question_id', format('practice_mul_%s_%s', a, b),
        'version', 1,
        'type', 'choice',
        'prompt', format(E'%s \\times %s', a, b),
        'options', (
          select jsonb_agg(option_value::text order by random())
          from unnest(array[a*b - 2, a*b - 1, a*b, a*b + 1]) as options(option_value)
        ),
        'answer', (a*b)::text,
        'seconds', 45,
        'subject', 'matematicas',
        'topic', 'enteros',
        'subtopic', 'multiplicacion'
      )
    end as question
    from exercises
  )
  select public.md_create_secure(
    p_setup, p_title, p_names, coalesce(jsonb_agg(question order by position), '[]'::jsonb)
  )
  from questions;
$$;

revoke execute on function public.md_create_demo(uuid, text, text[]) from public;
grant execute on function public.md_create_demo(uuid, text, text[]) to anon, authenticated, service_role;
