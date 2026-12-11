set local lock_timeout = '3s';

alter table math_duel.games add column creation_request bytea unique;

create function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  request_key bytea;
  result jsonb;
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception 'Clave docente inválida';
  end if;
  if p_request is null then
    raise exception 'Falta el identificador de creación';
  end if;

  -- El hash vincula la solicitud a la clave docente sin guardar otra copia de esa clave.
  request_key := sha256(convert_to(p_setup::text || ':' || p_request::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(encode(request_key, 'hex'), 0));
  select jsonb_build_object('id', id, 'admin', admin) into result
  from math_duel.games where creation_request = request_key;
  if found then return result; end if;

  case p_source
    when 'algebra' then result := public.md_create_algebra_calculus(p_setup, p_title, p_names);
    when 'curriculum' then result := public.md_create_curriculum(p_setup, p_title, p_names);
    when 'practice' then result := public.md_create_demo(p_setup, p_title, p_names);
    when 'custom' then
      if p_bank is null then raise exception 'Falta el banco de ejercicios'; end if;
      result := public.md_create_secure(p_setup, p_title, p_names, p_bank);
    else raise exception 'Banco de ejercicios desconocido';
  end case;

  update math_duel.games set creation_request = request_key where id = (result->>'id')::uuid;
  return result;
end
$body$;

revoke execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb) from public;
grant execute on function public.md_create_tournament(uuid, text, text[], text, uuid, jsonb)
  to anon, authenticated, service_role;
