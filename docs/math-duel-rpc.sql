-- Referencia de las RPC inspeccionadas el 7 de diciembre de 2026. No es una migración.

CREATE OR REPLACE FUNCTION public.md_create(p_title text, p_names text[], p_bank jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g math_duel.games; begin
if cardinality(p_names) not between 2 and 60 or cardinality(p_names) is null or jsonb_typeof(p_bank) <> 'array' or jsonb_array_length(p_bank)<cardinality(p_names)-(case when cardinality(p_names)%2=0 then 1 else 0 end) then raise exception 'Participantes o banco insuficientes'; end if;
insert into math_duel.games(title,bank) values(p_title,p_bank) returning * into g;
insert into math_duel.players(game,name) select g.id,trim(x) from unnest(p_names) x;
return jsonb_build_object('id',g.id,'admin',g.admin);
end $function$;

CREATE OR REPLACE FUNCTION public.md_create_secure(p_setup uuid, p_title text, p_names text[], p_bank jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ begin if not exists(select 1 from math_duel.setup_secret where token=p_setup) then raise exception 'Clave docente inválida'; end if; return public.md_create(p_title,p_names,p_bank); end $function$;

CREATE OR REPLACE FUNCTION public.md_action(p_game uuid, p_token uuid, p_action text, p_value text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g math_duel.games; p math_duel.players; is_admin boolean; ids uuid[]; n int; r int; i int; q jsonb; t timestamptz; ok boolean; rival uuid; pts numeric; result jsonb; begin
select * into g from math_duel.games where id=p_game for update;
if not found then raise exception 'Torneo inexistente'; end if;
is_admin:=g.admin=p_token;
select * into p from math_duel.players where game=p_game and token=p_token;
if not coalesce(is_admin,false) and p.id is null then raise exception 'Acceso inválido'; end if;
if p.id is not null then update math_duel.players set seen=clock_timestamp() where id=p.id; end if;
if p_action='absent' and is_admin and g.phase='lobby' then update math_duel.players set absent=not absent where game=p_game and id=p_value::uuid;
elsif p_action='schedule' and is_admin and g.phase='lobby' then
select array_agg(id order by random()) into ids from math_duel.players where game=p_game and not absent;
n:=cardinality(ids); if n is null or n<2 then raise exception 'Mínimo dos presentes'; end if;
if n%2=1 then ids:=array_append(ids,null::uuid); n:=n+1; end if;
for r in 1..n-1 loop
for i in 1..n/2 loop
insert into math_duel.matches values(p_game,r,coalesce(ids[i],ids[n+1-i]),case when ids[i] is null then null else ids[n+1-i] end);
end loop;
ids:=array[ids[1],ids[n]]||ids[2:n-1];
end loop;
update math_duel.games set phase='ready',round=1,rounds=n-1 where id=p_game;
elsif p_action='ready' and p.id is not null and not p.absent and g.phase='ready' then update math_duel.players set ready=g.round where id=p.id;
elsif p_action='start' and is_admin and g.phase='ready' then
if exists(select 1 from math_duel.players where game=p_game and not absent and (ready<>g.round or seen is null or seen<clock_timestamp()-interval '25 seconds')) then raise exception 'Faltan estudiantes preparados y conectados'; end if;
q:=g.bank->(g.round-1); t:=clock_timestamp()+interval '3 seconds';
update math_duel.games set phase='running',starts=t,ends=t+make_interval(secs=>(q->>'seconds')::int) where id=p_game;
elsif p_action='answer' and p.id is not null and not p.absent and g.phase='running' then
t:=clock_timestamp(); if t<g.starts or t>g.ends then raise exception 'Fuera de tiempo'; end if;
q:=g.bank->(g.round-1); ok:=trim(p_value)=q->>'answer';
if q->>'type'='integer' then if trim(p_value) !~ '^[+-]?[0-9]{1,12}$' then raise exception 'Escribe un entero'; end if; ok:=trim(p_value)::bigint=(q->>'answer')::bigint; end if;
select case when a=p.id then b else a end into rival from math_duel.matches where game=p_game and round=g.round and (a=p.id or b=p.id);
pts:=case when not ok then 0 when exists(select 1 from math_duel.answers where game=p_game and round=g.round and player=rival and correct) then 0.5 else 1 end;
insert into math_duel.answers values(p_game,g.round,p.id,p_value,ok,t,pts);
elsif p_action='next' and is_admin and g.phase='results' then
update math_duel.games set phase=case when round=rounds then 'finished' else 'ready' end,round=case when round=rounds then round else round+1 end,starts=null,ends=null where id=p_game;
elsif p_action not in ('state','ready','start','answer','next','schedule','absent') then raise exception 'Acción desconocida';
end if;
select * into g from math_duel.games where id=p_game;
if g.phase='running' and (clock_timestamp()>=g.ends or (select count(*) from math_duel.answers where game=p_game and round=g.round)=(select count(*) from math_duel.players where game=p_game and not absent)) then update math_duel.games set phase='results' where id=p_game returning * into g; end if;
q:=g.bank->(g.round-1);
return jsonb_build_object('title',g.title,'phase',g.phase,'round',g.round,'rounds',g.rounds,'starts',g.starts,'ends',g.ends,'now',clock_timestamp(),'me',p.id,'admin',is_admin,'question',case when (g.phase='running' and clock_timestamp()>=g.starts) or g.phase='results' then q-'answer' else null end,'solution',case when g.phase='results' then q->>'answer' end,
'players',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'absent',s.absent,'online',coalesce(s.seen>clock_timestamp()-interval '25 seconds',false),'ready',s.ready=g.round,'token',case when is_admin then s.token end,'points',coalesce((select sum(points) from math_duel.answers where game=p_game and player=s.id),0),'answered',exists(select 1 from math_duel.answers where game=p_game and round=g.round and player=s.id),'round_points',case when g.phase='results' or is_admin then (select points from math_duel.answers where game=p_game and round=g.round and player=s.id) end) order by s.name),'[]') from math_duel.players s where s.game=p_game),
'matches',(select coalesce(jsonb_agg(jsonb_build_object('a',a,'b',b)),'[]') from math_duel.matches where game=p_game and round=g.round));
end $function$;
