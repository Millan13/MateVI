alter table math_duel.games add column room_code uuid;
alter table math_duel.players add column join_request uuid;

create function public.md_room(
  p_game uuid,
  p_token uuid,
  p_action text,
  p_player uuid default null,
  p_request uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  room math_duel.games;
  seat_token uuid;
begin
  -- Las mutaciones comparten el bloqueo de md_action para coordinarse con schedule.
  if p_action in ('invite', 'release') then
    select * into room from math_duel.games
    where id = p_game and admin = p_token for update;
    if not found then
      raise exception using errcode = 'MDR01', message = 'Acceso exclusivo del docente.';
    end if;
  elsif p_action = 'claim' then
    select * into room from math_duel.games
    where id = p_game and room_code = p_token for update;
    if not found then
      raise exception using errcode = 'MDR01', message = 'Enlace de sala inválido.';
    end if;

    -- Una respuesta perdida puede recuperarse aunque el docente ya haya iniciado el torneo.
    select token into seat_token from math_duel.players
    where game = p_game and id = p_player and join_request = p_request;
    if found then
      return jsonb_build_object('token', seat_token);
    end if;
  elsif p_action = 'list' then
    select * into room from math_duel.games where id = p_game and room_code = p_token;
    if not found then
      raise exception using errcode = 'MDR01', message = 'Enlace de sala inválido.';
    end if;
  else
    raise exception using errcode = 'MDR04', message = 'Acción de sala desconocida.';
  end if;

  if room.phase <> 'lobby' then
    raise exception using errcode = 'MDR02', message = 'El acceso por QR se cerró al comenzar el torneo.';
  end if;

  case p_action
    when 'invite' then
      if room.room_code is null then
        update math_duel.games set room_code = gen_random_uuid() where id = p_game
        returning room_code into room.room_code;
      end if;
      return jsonb_build_object('code', room.room_code);
    when 'list' then
      return jsonb_build_object(
        'title', room.title,
        'players', (
          select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name), '[]'::jsonb)
          from math_duel.players
          where game = p_game and not absent and seen is null
        )
      );
    when 'claim' then
      if p_request is null then
        raise exception using errcode = 'MDR04', message = 'Vuelve a seleccionar tu nombre.';
      end if;
      update math_duel.players
      set token = gen_random_uuid(), seen = clock_timestamp(), join_request = p_request
      where game = p_game and id = p_player and not absent and seen is null
      returning token into seat_token;
      if not found then
        raise exception using errcode = 'MDR03', message = 'Ese lugar ya no está disponible. Elige tu nombre en la lista actualizada.';
      end if;
      return jsonb_build_object('token', seat_token);
    when 'release' then
      update math_duel.players
      set token = gen_random_uuid(), seen = null, ready = 0, join_request = null
      where game = p_game and id = p_player and seen is not null;
      return '{}'::jsonb;
  end case;
end
$body$;

revoke execute on function public.md_room(uuid, uuid, text, uuid, uuid) from public;
grant execute on function public.md_room(uuid, uuid, text, uuid, uuid) to anon, authenticated, service_role;
