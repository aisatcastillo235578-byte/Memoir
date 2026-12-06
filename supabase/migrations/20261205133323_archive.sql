-- Apply with the Supabase SQL editor or `supabase db push`.
-- No administrator or credentials are seeded. Add ONE existing Auth UUID manually.
begin;
create table public.administrators (
 singleton boolean primary key default true check(singleton),
 user_id uuid not null unique references auth.users(id) on delete cascade
);
alter table public.administrators enable row level security;
revoke all on public.administrators from public, anon, authenticated;
create function public.is_memoir_admin() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.administrators a join auth.sessions s on s.user_id=a.user_id
  where a.user_id = auth.uid() and s.id::text=(auth.jwt()->>'session_id'))
$$;
revoke all on function public.is_memoir_admin() from public, anon, authenticated, service_role;
grant execute on function public.is_memoir_admin() to authenticated;

create table public.chapters(id text primary key, position integer not null unique, title text not null);
insert into public.chapters values
 ('year-1',0,'1st Year'),('year-2',1,'2nd Year'),('year-3',2,'3rd Year'),
 ('year-4',3,'4th Year'),('ojt',4,'OJT'),('about',5,'About Me'),('contact',6,'Contact');
alter table public.chapters enable row level security;
revoke all on public.chapters from public,anon,authenticated;
grant select on public.chapters to anon,authenticated;
create policy chapters_read on public.chapters for select to anon,authenticated using(true);

-- Keep draft and published snapshots separate: editing a draft never changes
-- the published portfolio. The legacy identifiers remain stable during import.
create table public.projects(
 id text primary key check(id ~ '^[a-f0-9]{32}$'),
 chapter text not null references public.chapters(id),
 kind text not null check(kind in ('project','memory','about')),
 position integer not null check(position >= 0),
 draft jsonb not null check(jsonb_typeof(draft)='object'),
 published jsonb check(published is null or jsonb_typeof(published)='object'),
 revision integer not null default 1,
 updated timestamptz not null default now(), published_at timestamptz,
 check((chapter='about')=(kind='about'))
);
create unique index one_about on public.projects(kind) where kind='about';
create index projects_order on public.projects(chapter,kind,position,id);
create table public.reflections(
 id text primary key check(id ~ '^[a-f0-9]{32}$'),
 chapter text not null references public.chapters(id),
 kind text not null default 'reflection' check(kind='reflection'),
 position integer not null check(position >= 0),
 draft jsonb not null check(jsonb_typeof(draft)='object'),
 published jsonb check(published is null or jsonb_typeof(published)='object'),
 revision integer not null default 1,
 updated timestamptz not null default now(), published_at timestamptz
);
create index reflections_order on public.reflections(chapter,position,id);
create function public.revise_archive() returns trigger
language plpgsql set search_path='' as $$
begin
 new.revision := old.revision+1; new.updated := now();
 if new.published is distinct from old.published then
  new.published_at := case when new.published is null then null else now() end;
 end if;
 return new;
end $$;
revoke all on function public.revise_archive() from public,anon,authenticated,service_role;
create trigger projects_revision before update on public.projects for each row execute function public.revise_archive();
create trigger reflections_revision before update on public.reflections for each row execute function public.revise_archive();
alter table public.projects enable row level security;
alter table public.reflections enable row level security;
revoke all on public.projects,public.reflections from public,anon,authenticated;
-- RLS alone does NOT hide columns. Anonymous clients cannot select draft.
grant select(id,chapter,kind,position,published,published_at) on public.projects,public.reflections to anon;
grant select,insert,update,delete on public.projects,public.reflections to authenticated;
create policy projects_public on public.projects for select to anon using(published is not null);
create policy projects_admin on public.projects for all to authenticated using(public.is_memoir_admin()) with check(public.is_memoir_admin());
create policy reflections_public on public.reflections for select to anon using(published is not null);
create policy reflections_admin on public.reflections for all to authenticated using(public.is_memoir_admin()) with check(public.is_memoir_admin());

create table public.attachments(
 id text primary key check(id ~ '^[a-f0-9]{32}$'),
 storage_path text not null unique check(storage_path ~ '^[a-f0-9]{32}\.(webp|pdf)$'),
 name text not null, mime text not null check(mime in ('image/webp','application/pdf')),
 bytes integer not null check(bytes>0 and bytes<=10485760),
 width integer not null default 0, height integer not null default 0,
 created timestamptz not null default now()
);
create function public.mediapublished(media_id text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where published is not null and
  jsonb_path_exists(published,'$.** ? (@ == $id)',jsonb_build_object('id',media_id)))
 or exists(select 1 from public.reflections where published is not null and
  jsonb_path_exists(published,'$.** ? (@ == $id)',jsonb_build_object('id',media_id)))
$$;
revoke all on function public.mediapublished(text) from public,anon,authenticated,service_role;
-- Public read policies require this boolean predicate; no private data is returned.
grant execute on function public.mediapublished(text) to anon;
alter table public.attachments enable row level security;
revoke all on public.attachments from public,anon,authenticated;
grant select on public.attachments to anon;
grant select,insert,update,delete on public.attachments to authenticated;
create policy attachments_public on public.attachments for select to anon using(public.mediapublished(id));
create policy attachments_admin on public.attachments for all to authenticated using(public.is_memoir_admin()) with check(public.is_memoir_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('memoir-private','memoir-private',false,10485760,array['image/webp','application/pdf']);
create policy memoir_files_admin on storage.objects for all to authenticated
 using(bucket_id='memoir-private' and public.is_memoir_admin())
 with check(bucket_id='memoir-private' and public.is_memoir_admin());
create policy memoir_files_public on storage.objects for select to anon
 using(bucket_id='memoir-private' and exists(select 1 from public.attachments a where a.storage_path=storage.objects.name and public.mediapublished(a.id)));

-- A transaction, rather than partially successful client-side reordering.
create function public.reorder_archive(p_chapter text,p_kind text,p_ids text[]) returns void
language plpgsql security invoker set search_path='' as $$
declare existing text[]; item text; i integer:=0;
begin
 if not public.is_memoir_admin() then raise insufficient_privilege; end if;
 if p_kind='reflection' then
  perform 1 from public.reflections where chapter=p_chapter for update;
  select array_agg(id order by id) into existing from public.reflections where chapter=p_chapter;
 else
  perform 1 from public.projects where chapter=p_chapter and kind=p_kind for update;
  select array_agg(id order by id) into existing from public.projects where chapter=p_chapter and kind=p_kind;
 end if;
 if coalesce(existing,'{}') is distinct from array(select unnest(p_ids) order by 1) then raise exception 'Invalid order'; end if;
 foreach item in array p_ids loop
  if p_kind='reflection' then update public.reflections set position=i where id=item;
  else update public.projects set position=i where id=item; end if;
  i:=i+1;
 end loop;
end $$;
revoke all on function public.reorder_archive(text,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.reorder_archive(text,text,text[]) to authenticated;

-- Shared login budget works across Vercel instances. Keys are HMACs generated
-- only by the server; no email addresses or IP addresses are stored here.
-- HMAC secrecy is not authorization: EXECUTE is restricted to service_role.
create table public.login_attempts(key text primary key, attempts integer not null, expires timestamptz not null);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from public,anon,authenticated;
create function public.consume_login_budget(p_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare count_now integer;
begin
 if p_key !~ '^[a-f0-9]{64}$' then return false; end if;
 perform pg_advisory_xact_lock(7261901);
 delete from public.login_attempts where expires<now();
 if not exists(select 1 from public.login_attempts where key=p_key)
  and (select count(*) from public.login_attempts)>=10000 then return false; end if;
 insert into public.login_attempts values(p_key,1,now()+interval '15 minutes')
 on conflict(key) do update set attempts=public.login_attempts.attempts+1
 returning attempts into count_now;
 return count_now<=10;
end $$;
revoke all on function public.consume_login_budget(text) from public,anon,authenticated,service_role;
grant execute on function public.consume_login_budget(text) to service_role;
commit;
