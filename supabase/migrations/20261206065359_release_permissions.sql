-- Supabase's automatic RLS event trigger is not an application RPC. Retain
-- its owner and event-trigger behavior while removing public EXECUTE grants.
-- The guard also supports installations without this platform helper.
begin;
do $$
begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
  execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
 end if;
end;
$$;
commit;
