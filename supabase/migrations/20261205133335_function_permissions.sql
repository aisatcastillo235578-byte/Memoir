-- Upgrade existing installations without changing tables, data, or function signatures.
-- Safe after either the original or revised 202612050001_archive.sql.
-- Review before applying. No hosted database is modified by generating this file.
begin;
revoke all on public.administrators,public.chapters,public.projects,
 public.reflections,public.attachments,public.login_attempts from public;

revoke all on function public.consume_login_budget(text) from public,anon,authenticated,service_role;
grant execute on function public.consume_login_budget(text) to service_role;

revoke all on function public.is_memoir_admin() from public,anon,authenticated,service_role;
grant execute on function public.is_memoir_admin() to authenticated;

-- Required by anonymous published-attachment and Storage SELECT policies.
revoke all on function public.mediapublished(text) from public,anon,authenticated,service_role;
grant execute on function public.mediapublished(text) to anon;

revoke all on function public.reorder_archive(text,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.reorder_archive(text,text,text[]) to authenticated;

-- Trigger invocation is unaffected by removing direct client EXECUTE grants.
revoke all on function public.revise_archive() from public,anon,authenticated,service_role;
commit;
