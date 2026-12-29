alter table kuttiplay.devices add column credential bytea unique;
alter table kuttiplay.invitations add column slot smallint check(slot between 1 and 4);
create table kuttiplay.signals(
 pair uuid primary key references kuttiplay.pairings on delete cascade,
 request_id uuid not null default gen_random_uuid(),
 offer text not null, answer text,
 expires timestamptz not null default now()+interval '40 seconds'
);
alter table kuttiplay.signals enable row level security;
revoke all on kuttiplay.signals from public,anon,authenticated;
create index signals_expiry on kuttiplay.signals(expires);
create function kuttiplay.exchange(op text, secret text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 h bytea; dev uuid; kind_needed text; result jsonb; target uuid; partner uuid;
 code bytea; chosen int; pid uuid; req uuid; item record;
begin
 if secret is null or secret !~ '^[A-Za-z0-9_-]{24}$' or octet_length(args::text)>26000 then return null; end if;
 h:=extensions.digest(secret,'sha256');
 kind_needed:=case when op in ('claim','offer','receive','done') then 'remote' else 'tv' end;
 select id into dev from kuttiplay.devices where credential=h and kind=kind_needed;
 if op='open' then
   if (args->>'code') is null or (args->>'code') !~ '^[A-Za-z0-9_-]{24}$' or (args->>'slot') is null or (args->>'slot') !~ '^[1-4]$' then return null; end if;
   chosen:=(args->>'slot')::int;
   if dev is null then
     perform pg_advisory_xact_lock(6171701);
     delete from kuttiplay.devices d where d.kind='tv' and d.created_at<now()-interval '1 day' and not exists(select 1 from kuttiplay.pairings p where p.tv_id=d.id) and not exists(select 1 from kuttiplay.invitations i where i.tv_id=d.id and i.expires_at>now());
     if (select count(*) from kuttiplay.devices where kind='tv')>=100 then return null; end if;
     insert into kuttiplay.devices(kind,credential) values('tv',h) returning id into dev;
   end if;
   perform 1 from kuttiplay.devices where id=dev for update;
   if exists(select 1 from kuttiplay.pairings where tv_id=dev and player_slot=chosen) then return null; end if;
   insert into kuttiplay.invitations(tv_id,token_hash,slot) values(dev,extensions.digest(args->>'code','sha256'),chosen)
    on conflict(tv_id) do update set token_hash=excluded.token_hash,slot=excluded.slot,created_at=excluded.created_at,expires_at=excluded.expires_at;
   return 'true';
 elsif op='claim' then
   code:=extensions.digest(args->>'code','sha256');
   select tv_id,slot into target,chosen from kuttiplay.invitations where token_hash=code and expires_at>clock_timestamp() for update;
   if not found or chosen is null or dev is not null then return null; end if;
   insert into kuttiplay.devices(kind,credential) values('remote',h) returning id into dev;
   pid:=kuttiplay.claim_invitation(code,dev,chosen);
   if pid is null then delete from kuttiplay.devices where id=dev;return null;end if;
   return to_jsonb(chosen);
 end if;
 if dev is null then return null;end if;
 if op='cancel' then
   delete from kuttiplay.invitations where tv_id=dev and token_hash=extensions.digest(args->>'code','sha256');
   return 'true';
 elsif op='forget' then
   delete from kuttiplay.pairings where tv_id=dev and remote_id=(args->>'remote')::uuid returning remote_id into partner;
   delete from kuttiplay.devices where id=partner and kind='remote';
   return 'true';
 elsif op='offer' then
   select id into pid from kuttiplay.pairings where remote_id=dev;
   if pid is null or coalesce(length(args->>'sdp'),0) not between 50 and 24000 then return null;end if;
   insert into kuttiplay.signals(pair,offer) values(pid,args->>'sdp')
   on conflict(pair) do update set request_id=excluded.request_id,offer=excluded.offer,answer=null,expires=excluded.expires returning request_id into req;
   return to_jsonb(req);
 elsif op='listen' then
   delete from kuttiplay.signals where expires<=now();
   select coalesce(jsonb_agg(jsonb_build_object('remote',p.remote_id,'slot',p.player_slot,'request',s.request_id,'offer',s.offer)),'[]') into result
    from kuttiplay.pairings p left join kuttiplay.signals s on s.pair=p.id and s.answer is null and s.expires>now() where p.tv_id=dev;
   return result;
 elsif op='answer' and length(args->>'sdp') between 50 and 24000 then
   update kuttiplay.signals s set answer=args->>'sdp' from kuttiplay.pairings p where p.id=s.pair and p.tv_id=dev and s.request_id=(args->>'request')::uuid and s.expires>now() and s.answer is null;
   return to_jsonb(found);
 elsif op='receive' then
   select to_jsonb(s.answer) into result from kuttiplay.signals s join kuttiplay.pairings p on p.id=s.pair where p.remote_id=dev and s.request_id=(args->>'request')::uuid and s.expires>now();
   return result;
 elsif op='done' then
   delete from kuttiplay.signals s using kuttiplay.pairings p where p.id=s.pair and p.remote_id=dev and s.request_id=(args->>'request')::uuid;
   return 'true';
 end if;
 return null;
end $$;
revoke all on function kuttiplay.exchange(text,text,jsonb) from public,anon,authenticated;
grant execute on function kuttiplay.exchange(text,text,jsonb) to anon;
create function public.kp_connect(op text, secret text, args jsonb)
returns jsonb language sql security invoker set search_path='' begin atomic
 select kuttiplay.exchange(op,secret,args);
end;
revoke all on function public.kp_connect(text,text,jsonb) from public,authenticated;
grant execute on function public.kp_connect(text,text,jsonb) to anon;
notify pgrst,'reload schema';
