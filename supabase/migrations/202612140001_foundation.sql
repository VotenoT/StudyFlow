begin;
create table public.sf_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'student' check(role in ('student','admin'))
);
alter table public.sf_members enable row level security;
revoke all on public.sf_members from anon, authenticated;
grant select on public.sf_members to authenticated;
create policy sf_own_membership on public.sf_members for select to authenticated using (user_id=(select auth.uid()));
create table public.sf_personal (
 user_id uuid primary key references public.sf_members(user_id) on delete cascade,
 content jsonb not null default '{}'::jsonb check(jsonb_typeof(content)='object' and octet_length(content::text)<=65536)
);
alter table public.sf_personal enable row level security;
revoke all on public.sf_personal from anon,authenticated;
grant select,insert,update on public.sf_personal to authenticated;
create policy sf_personal_read on public.sf_personal for select to authenticated using (user_id=(select auth.uid()));
create policy sf_personal_insert on public.sf_personal for insert to authenticated with check (user_id=(select auth.uid()));
create policy sf_personal_update on public.sf_personal for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('studyflow-album','studyflow-album',false,8388608,array['image/jpeg','image/png','image/webp']);
create policy sf_album_read on storage.objects for select to authenticated using (bucket_id='studyflow-album' and exists(select 1 from public.sf_members where user_id=(select auth.uid())));
create policy sf_album_insert on storage.objects for insert to authenticated with check (bucket_id='studyflow-album' and (select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.sf_members where user_id=(select auth.uid()) and role='admin'));
create policy sf_album_delete on storage.objects for delete to authenticated using (bucket_id='studyflow-album' and (select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.sf_members where user_id=(select auth.uid()) and role='admin'));
commit;
