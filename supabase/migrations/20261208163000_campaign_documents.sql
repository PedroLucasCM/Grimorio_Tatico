create table if not exists public.campaign_documents (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  doc_type text not null default 'note' check (doc_type in ('note', 'pdf')),
  content text not null default '',
  pdf_path text,
  pdf_filename text,
  pdf_size_bytes bigint check (pdf_size_bytes is null or pdf_size_bytes > 0),
  is_shared boolean not null default false,
  shared_with_user_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaign_documents_type_payload_chk check (
    (doc_type = 'note' and pdf_path is null)
    or (doc_type = 'pdf' and pdf_path is not null)
  )
);

create index if not exists campaign_documents_campaign_updated_idx
  on public.campaign_documents (campaign_id, updated_at desc);

drop trigger if exists campaign_documents_set_updated_at on public.campaign_documents;
create trigger campaign_documents_set_updated_at
before update on public.campaign_documents
for each row execute function public.set_updated_at();

alter table public.campaign_documents enable row level security;

drop policy if exists "Campaign members read own or shared documents" on public.campaign_documents;
create policy "Campaign members read own or shared documents"
  on public.campaign_documents for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (
      author_user_id = auth.uid()
      or (
        is_shared = true
        and (
          public.is_campaign_master(campaign_id)
          or cardinality(shared_with_user_ids) = 0
          or auth.uid() = any(shared_with_user_ids)
        )
      )
    )
  );

drop policy if exists "Campaign members create notes and masters create shared or pdf documents" on public.campaign_documents;
create policy "Campaign members create notes and masters create shared or pdf documents"
  on public.campaign_documents for insert to authenticated
  with check (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
    and (
      public.is_campaign_master(campaign_id)
      or (
        doc_type = 'note'
        and pdf_path is null
        and is_shared = false
        and cardinality(shared_with_user_ids) = 0
      )
    )
  );

drop policy if exists "Authors update their documents" on public.campaign_documents;
create policy "Authors update their documents"
  on public.campaign_documents for update to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
  )
  with check (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
    and (
      public.is_campaign_master(campaign_id)
      or (
        doc_type = 'note'
        and pdf_path is null
        and is_shared = false
        and cardinality(shared_with_user_ids) = 0
      )
    )
  );

drop policy if exists "Authors delete their documents" on public.campaign_documents;
create policy "Authors delete their documents"
  on public.campaign_documents for delete to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and author_user_id = auth.uid()
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-documents', 'campaign-documents', false, 20971520, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Campaign members read accessible document files" on storage.objects;
create policy "Campaign members read accessible document files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'campaign-documents'
    and public.is_campaign_member(((storage.foldername(name))[1])::uuid)
    and (
      public.is_campaign_master(((storage.foldername(name))[1])::uuid)
      or exists (
        select 1
        from public.campaign_documents d
        where d.pdf_path = name
          and d.campaign_id = ((storage.foldername(name))[1])::uuid
          and d.is_shared = true
          and (
            cardinality(d.shared_with_user_ids) = 0
            or auth.uid() = any(d.shared_with_user_ids)
          )
      )
    )
  );

drop policy if exists "Masters upload campaign document files" on storage.objects;
create policy "Masters upload campaign document files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'campaign-documents'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Masters delete campaign document files" on storage.objects;
create policy "Masters delete campaign document files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'campaign-documents'
    and public.is_campaign_master(((storage.foldername(name))[1])::uuid)
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_documents'
    ) then
      execute 'alter publication supabase_realtime add table public.campaign_documents';
    end if;
  end if;
end;
$$;
