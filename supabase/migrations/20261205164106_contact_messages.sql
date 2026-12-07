begin;

create table public.contact_messages (
 id uuid primary key,
 sender_name text not null check(length(sender_name) between 1 and 100),
 email text not null check(length(email) between 3 and 254),
 message text not null check(length(message) between 1 and 5000),
 created_at timestamptz not null default now(),
 is_read boolean not null default false,
 notification_status text not null default 'not_configured' check(notification_status in ('not_configured','sent','failed')),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$')
);
create index contact_messages_newest on public.contact_messages(created_at desc,id);
create index contact_messages_fingerprint on public.contact_messages(fingerprint,created_at);
create table public.contact_submission_limits (
 key text primary key,
 attempts integer not null,
 started_at timestamptz not null
);
alter table public.contact_messages enable row level security;
alter table public.contact_submission_limits enable row level security;
revoke all on public.contact_messages,public.contact_submission_limits from public,anon,authenticated,service_role;
grant select(id,sender_name,email,message,created_at,is_read,notification_status),delete on public.contact_messages to authenticated;
grant update(is_read) on public.contact_messages to authenticated;
create policy contact_admin_read on public.contact_messages for select to authenticated using ((select public.is_memoir_admin()));
create policy contact_admin_update on public.contact_messages for update to authenticated using ((select public.is_memoir_admin())) with check ((select public.is_memoir_admin()));
create policy contact_admin_delete on public.contact_messages for delete to authenticated using ((select public.is_memoir_admin()));

-- Server-only capability probe. No message data or counts are public.
create function public.contact_form_ready() returns boolean language sql stable set search_path='' as $$ select true $$;

-- Only the trusted API may invoke this transaction. Separate budgets never
-- consume administrator login attempts. Locking the email budget serializes
-- deduplication; UPSERT locks make limits safe across Vercel instances.
create function public.accept_contact_message(p_id uuid,p_name text,p_email text,p_message text,p_ip text,p_fingerprint text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare existing public.contact_messages; budget integer; k text;
begin
 if length(p_name) not between 1 and 100 or length(p_email) not between 3 and 254
 or length(p_message) not between 1 and 5000 or p_ip !~ '^[a-f0-9]{64}$' or p_fingerprint !~ '^[a-f0-9]{64}$'
 or p_name is null or p_email is null or p_message is null or p_id is null or p_ip is null or p_fingerprint is null
 then raise exception 'Invalid message' using errcode='22023'; end if;
 k := 'email:' || pg_catalog.md5(lower(p_email));
 insert into public.contact_submission_limits values(k,0,now()) on conflict(key) do nothing;
 perform 1 from public.contact_submission_limits where key=k for update;
 select * into existing from public.contact_messages where id=p_id;
 if found then
  if existing.fingerprint<>p_fingerprint then return jsonb_build_object('status','conflict'); end if;
  return jsonb_build_object('status','ok','created',false,'id',existing.id);
 end if;
 select * into existing from public.contact_messages where fingerprint=p_fingerprint and created_at>now()-interval '24 hours' limit 1;
 if found then return jsonb_build_object('status','ok','created',false,'id',existing.id); end if;
 foreach k in array array[k,'ip:'||p_ip,'global'] loop
  insert into public.contact_submission_limits values(k,1,now()) on conflict(key) do update
  set attempts=case when contact_submission_limits.started_at < now()-interval '1 hour' then 1 else contact_submission_limits.attempts+1 end,
      started_at=case when contact_submission_limits.started_at < now()-interval '1 hour' then now() else contact_submission_limits.started_at end
  returning attempts into budget;
  if budget>(case when k='global' then 100 else 5 end) then return jsonb_build_object('status','limited'); end if;
 end loop;
 insert into public.contact_messages(id,sender_name,email,message,fingerprint) values(p_id,p_name,p_email,p_message,p_fingerprint)
 on conflict(id) do nothing;
 if not found then return jsonb_build_object('status','conflict'); end if;
 delete from public.contact_submission_limits where started_at<now()-interval '2 days';
 return jsonb_build_object('status','ok','created',true,'id',p_id);
end $$;

create function public.record_contact_notification(p_id uuid,p_status text) returns void language sql security definer set search_path='' as $$
 update public.contact_messages set notification_status=p_status where id=p_id and p_status in ('sent','failed');
$$;
-- SECURITY INVOKER: the caller's column grants and RLS remain authoritative.
create function public.contact_inbox(p_query text default '',p_status text default 'all',p_offset integer default 0)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'messages',coalesce((select jsonb_agg(to_jsonb(m)) from (
  select id,sender_name,email,message,created_at,is_read,notification_status from public.contact_messages
  where ((p_status='all') or is_read=(p_status='read'))
   and (position(lower(p_query) in lower(sender_name||' '||email||' '||message))>0 or p_query='')
  order by created_at desc,id limit 25 offset greatest(0,least(p_offset,100000))
 )m),'[]'::jsonb),
 'total',(select count(*) from public.contact_messages where ((p_status='all') or is_read=(p_status='read')) and (position(lower(p_query) in lower(sender_name||' '||email||' '||message))>0 or p_query='')),
 'unread',(select count(*) from public.contact_messages where not is_read));
$$;
revoke all on function public.contact_inbox(text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.contact_inbox(text,text,integer) to authenticated;
revoke all on function public.contact_form_ready(),public.accept_contact_message(uuid,text,text,text,text,text),public.record_contact_notification(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.contact_form_ready(),public.accept_contact_message(uuid,text,text,text,text,text),public.record_contact_notification(uuid,text) to service_role;
commit;
