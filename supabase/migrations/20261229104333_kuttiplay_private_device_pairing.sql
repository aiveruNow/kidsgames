create schema kuttiplay;
revoke all on schema kuttiplay from public, anon, authenticated;
create table kuttiplay.devices (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('tv','remote')),
 created_at timestamptz not null default now(),
 unique(id,kind)
);
create table kuttiplay.invitations (
 id uuid primary key default gen_random_uuid(),
 tv_id uuid not null,
 tv_kind text generated always as ('tv'::text) stored,
 token_hash bytea unique not null check(octet_length(token_hash)=32),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '2 minutes',
 check(expires_at>created_at and expires_at<=created_at+interval '2 minutes'),
 foreign key(tv_id,tv_kind) references kuttiplay.devices(id,kind) on delete cascade,
 unique(tv_id)
);
create index invitations_expiry on kuttiplay.invitations(expires_at);
create table kuttiplay.pairings (
 id uuid primary key default gen_random_uuid(),
 tv_id uuid not null,
 remote_id uuid not null,
 tv_kind text generated always as ('tv'::text) stored,
 remote_kind text generated always as ('remote'::text) stored,
 player_slot smallint not null check(player_slot between 1 and 4),
 created_at timestamptz not null default now(),
 foreign key(tv_id,tv_kind) references kuttiplay.devices(id,kind) on delete cascade,
 foreign key(remote_id,remote_kind) references kuttiplay.devices(id,kind) on delete cascade,
 unique(tv_id,player_slot), unique(remote_id,tv_id)
);
alter table kuttiplay.devices enable row level security;
alter table kuttiplay.invitations enable row level security;
alter table kuttiplay.pairings enable row level security;
revoke all on all tables in schema kuttiplay from public, anon, authenticated;
-- A failed insert rolls back consumption. A concurrent second claim cannot reuse an invitation.
create function kuttiplay.claim_invitation(p_hash bytea,p_remote uuid,p_slot integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare target uuid; result uuid;
begin
 delete from kuttiplay.invitations where token_hash=p_hash and expires_at>clock_timestamp() returning tv_id into target;
 if target is null then return null; end if;
 insert into kuttiplay.pairings(tv_id,remote_id,player_slot) values(target,p_remote,p_slot) returning id into result;
 return result;
end;
$$;
revoke all on function kuttiplay.claim_invitation(bytea,uuid,integer) from public,anon,authenticated;
