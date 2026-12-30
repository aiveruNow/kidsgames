alter table kuttiplay.devices add column seen_at timestamptz;
alter table kuttiplay.invitations add column pin_hash bytea unique, add column pin_token bytea;
create table kuttiplay.pin_budget (singleton boolean primary key check(singleton), since timestamptz, hits int);
alter table kuttiplay.pin_budget enable row level security;
revoke all on kuttiplay.pin_budget from public,anon,authenticated;
insert into kuttiplay.pin_budget values(true,now(),0);
create function kuttiplay.directory(op text, secret text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 h bytea; tv uuid; pin text; ticket kuttiplay.invitations%rowtype; device uuid; result jsonb;
begin
 if secret is null or secret !~ '^[A-Za-z0-9_-]{24}$' or octet_length(args::text)>26000 then return null; end if;
 h:=extensions.digest(secret,'sha256');
 if op='screen' then
   select jsonb_build_object('id',t.id,'slot',p.player_slot,'online',coalesce(t.seen_at>now()-interval '32 seconds',false))
    into result from kuttiplay.devices r join kuttiplay.pairings p on p.remote_id=r.id
    join kuttiplay.devices t on t.id=p.tv_id where r.credential=h and r.kind='remote';
   return result;
 elsif op='display' then
   if kuttiplay.exchange('open',secret,args) is distinct from 'true'::jsonb then return null; end if;
   pin:=lpad(((('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint)%100000000)::text,8,'0');
   update kuttiplay.invitations set pin_hash=extensions.digest(pin,'sha256'),pin_token=token_hash
    where tv_id=(select id from kuttiplay.devices where credential=h and kind='tv') and token_hash=extensions.digest(args->>'code','sha256');
   if found then return to_jsonb(pin);end if;
   return null;
 elsif op='join_pin' then
   pin:=args->>'pin';
   if pin is null or pin !~ '^[0-9]{8}$' then return null;end if;
   -- Shared limit for this small installation, independent of client supplied IDs.
   update kuttiplay.pin_budget set hits=case when since<now()-interval '1 minute' then 1 else hits+1 end,
     since=case when since<now()-interval '1 minute' then now() else since end
     where hits<20 or since<now()-interval '1 minute';
   if not found then return '"limited"';end if;
   select * into ticket from kuttiplay.invitations where pin_hash=extensions.digest(pin,'sha256')
    and pin_token=token_hash and expires_at>clock_timestamp() and slot is not null for update;
   if not found then return null;end if;
   if jsonb_typeof(args->'known')='array' and (args->'known') ? ticket.tv_id::text then
    return jsonb_build_object('existing',ticket.tv_id);
   end if;
   insert into kuttiplay.devices(kind,credential) values('remote',h) on conflict do nothing returning id into device;
   if device is null then return null;end if;
   if kuttiplay.claim_invitation(ticket.token_hash,device,ticket.slot) is null then
    delete from kuttiplay.devices where id=device;return null;
   end if;
   return jsonb_build_object('id',ticket.tv_id,'slot',ticket.slot);
 elsif op='listen' then
   update kuttiplay.devices set seen_at=now() where credential=h and kind='tv' and (seen_at is null or seen_at<now()-interval '10 seconds');
 end if;
 return kuttiplay.exchange(op,secret,args);
end $$;
revoke all on function kuttiplay.directory(text,text,jsonb) from public,anon,authenticated;
grant execute on function kuttiplay.directory(text,text,jsonb) to anon;
create or replace function public.kp_connect(op text,secret text,args jsonb)
returns jsonb language sql security invoker set search_path='' begin atomic
 select kuttiplay.directory(op,secret,args);
end;
notify pgrst,'reload schema';
