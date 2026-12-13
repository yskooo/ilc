-- Isolated from the legacy UUID prototype schema. Preserve string IDs, order,
-- nullable fields, and existing password hashes across the cutover.
begin;
create schema if not exists ilc_private;
revoke all on schema ilc_private from public, anon, authenticated;
create table ilc_private.collections (
  name text primary key,
  revision bigint not null default 1,
  is_array boolean not null
);
create table ilc_private.records (
  collection text references ilc_private.collections(name),
  position integer not null,
  payload jsonb not null,
  primary key (collection,position)
);
alter table ilc_private.records enable row level security;
alter table ilc_private.collections enable row level security;
revoke all on all tables in schema ilc_private from public, anon, authenticated;

create function public.ilc_read() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'versions',jsonb_object_agg(c.name,c.revision),
    'data',jsonb_object_agg(c.name,case when c.is_array then coalesce(r.items,'[]'::jsonb) else r.items->0 end)
  ) from ilc_private.collections c
  left join lateral (
    select jsonb_agg(payload order by position) as items
    from ilc_private.records where collection=c.name
  ) r on true
$$;

-- Serialize edits and verify the read versions before changing any rows.
-- Never publish half a redemption, registration or merchant approval.
create function public.ilc_commit(expected jsonb, changes jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  field text;
  value_json jsonb;
  current_versions jsonb;
begin
  perform pg_advisory_xact_lock(43219078);
  select coalesce(jsonb_object_agg(name,revision),'{}'::jsonb) into current_versions
  from ilc_private.collections;
  if current_versions is distinct from expected then return false; end if;
  for field,value_json in select * from jsonb_each(changes) loop
    insert into ilc_private.collections as c(name,is_array) values(field,jsonb_typeof(value_json)='array')
    on conflict(name) do update set revision=c.revision+1,is_array=excluded.is_array;
    if jsonb_typeof(value_json)<>'array' then value_json:=jsonb_build_array(value_json); end if;
    insert into ilc_private.records as r(collection,position,payload)
      select field,idx::integer,item from jsonb_array_elements(value_json) with ordinality as a(item,idx)
    on conflict(collection,position) do update set payload=excluded.payload
      where r.payload is distinct from excluded.payload;
    delete from ilc_private.records where collection=field and position>jsonb_array_length(value_json);
  end loop;
  return true;
end $$;
revoke all on function public.ilc_read(),public.ilc_commit(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ilc_read(),public.ilc_commit(jsonb,jsonb) to service_role;
commit;
