-- TenderPulse Pakistan schema. Run in Supabase SQL editor.
create extension if not exists pgcrypto;
create table if not exists profiles(id uuid primary key references auth.users(id),email text,role text check(role in ('user','subscriber','admin')) default 'user',pec_category text,company text,created_at timestamptz default now());
create table if not exists subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),plan text,status text,trial_ends_at timestamptz,current_period_end timestamptz,created_at timestamptz default now());
create table if not exists payment_proofs(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),plan text,method text,reference text,amount numeric,receipt_url text,status text default 'pending',created_at timestamptz default now());
create table if not exists tenders(id text primary key,source text,province text,district text,department text,title text,title_urdu text,category text,pec_category text,pec_codes text[],estimated_cost numeric,cdr_percent numeric,tender_fee numeric,closing_at timestamptz,opening_at timestamptz,status text,scope text,cutout_url text,raw_url text,is_sample boolean default false,created_at timestamptz default now());
create table if not exists corrigendums(id uuid primary key default gen_random_uuid(),tender_id text references tenders(id),note text,raw_url text,created_at timestamptz default now());
create table if not exists bid_pipeline(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),tender_id text references tenders(id),stage text,note text,updated_at timestamptz default now(),unique(user_id,tender_id));
create table if not exists alert_preferences(user_id uuid primary key references profiles(id),whatsapp text,digest_time time default '12:00',districts text[],min_value numeric,max_value numeric,pec_codes text[]);
create table if not exists agent_logs(id uuid primary key default gen_random_uuid(),agent text,status text,message text,created_at timestamptz default now());
alter table profiles enable row level security;alter table subscriptions enable row level security;alter table payment_proofs enable row level security;
alter table tenders enable row level security;alter table corrigendums enable row level security;alter table bid_pipeline enable row level security;
alter table alert_preferences enable row level security;alter table agent_logs enable row level security;
drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all using(auth.uid()=id) with check(auth.uid()=id);
drop policy if exists "own subs" on subscriptions;
create policy "own subs" on subscriptions for select using(auth.uid()=user_id);
drop policy if exists "own payments" on payment_proofs;
create policy "own payments" on payment_proofs for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
-- Public may read basic tender rows; gate cost/CDR in API/view for non-subscribers in production.
drop policy if exists "read tenders" on tenders;
create policy "read tenders" on tenders for select using(true);
drop policy if exists "read corrigendums" on corrigendums;
create policy "read corrigendums" on corrigendums for select using(true);
drop policy if exists "own pipeline" on bid_pipeline;
create policy "own pipeline" on bid_pipeline for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "own alerts" on alert_preferences;
create policy "own alerts" on alert_preferences for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "admin logs" on agent_logs;
create policy "admin logs" on agent_logs for select using(exists(select 1 from profiles where id=auth.uid() and role='admin'));

-- ===== Login + payment integration (2026-12-31) =====
alter table payment_proofs add column if not exists reviewed_by uuid references profiles(id);
alter table payment_proofs add column if not exists reviewed_at timestamptz;
alter table profiles add column if not exists company text;

-- Auto-create profile on signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id,email,company) values(new.id,new.email,new.raw_user_meta_data->>'company')
  on conflict(id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Admin access (role='admin' in profiles; set manually for owner)
drop policy if exists "admin read profiles" on profiles;
create policy "admin read profiles" on profiles for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "admin read payments" on payment_proofs;
create policy "admin read payments" on payment_proofs for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));
drop policy if exists "admin read subs" on subscriptions;
create policy "admin read subs" on subscriptions for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));

-- Private receipt storage
insert into storage.buckets(id,name,public) values('payment-receipts','payment-receipts',false)
  on conflict(id) do nothing;
drop policy if exists "own receipt upload" on storage.objects;
create policy "own receipt upload" on storage.objects for insert to authenticated
  with check(bucket_id='payment-receipts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "own receipt read" on storage.objects;
create policy "own receipt read" on storage.objects for select to authenticated
  using(bucket_id='payment-receipts' and ((storage.foldername(name))[1]=auth.uid()::text
    or exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin')));

-- ===== SaaS completeness (2026-12-31) =====
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists onboarded boolean default false;
create table if not exists support_tickets(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),subject text,message text,status text default 'open',created_at timestamptz default now());
create table if not exists notifications(id uuid primary key default gen_random_uuid(),user_id uuid references profiles(id),title text,body text,read boolean default false,created_at timestamptz default now());
alter table support_tickets enable row level security;
alter table notifications enable row level security;
drop policy if exists "own tickets" on support_tickets;
create policy "own tickets" on support_tickets for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "own notifications" on notifications;
create policy "own notifications" on notifications for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "admin read tickets" on support_tickets;
create policy "admin read tickets" on support_tickets for select using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));

-- ===== Principal audit fixes (2026-12-31) =====
-- RLS recursion fix: admin check via security-definer function, never a
-- profiles subquery inside a profiles policy.
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;
drop policy if exists "admin read profiles" on profiles;
drop policy if exists "admin read payments" on payment_proofs;
drop policy if exists "admin read subs" on subscriptions;
drop policy if exists "admin read tickets" on support_tickets;
drop policy if exists "admin logs" on agent_logs;
drop policy if exists "own receipt read" on storage.objects;
drop policy if exists "admin read profiles" on profiles;
create policy "admin read profiles" on profiles for select using(public.is_admin());
drop policy if exists "admin read payments" on payment_proofs;
create policy "admin read payments" on payment_proofs for select using(public.is_admin());
drop policy if exists "admin read subs" on subscriptions;
create policy "admin read subs" on subscriptions for select using(public.is_admin());
drop policy if exists "admin read tickets" on support_tickets;
create policy "admin read tickets" on support_tickets for select using(public.is_admin());
drop policy if exists "admin logs" on agent_logs;
create policy "admin logs" on agent_logs for select using(public.is_admin());
drop policy if exists "own receipt read" on storage.objects;
create policy "own receipt read" on storage.objects for select to authenticated
  using(bucket_id='payment-receipts' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));

-- Bid Room persistence (docs checklist / team tasks / vendor quotes)
alter table bid_pipeline add column if not exists docs jsonb default '[]'::jsonb;
alter table bid_pipeline add column if not exists tasks jsonb default '[]'::jsonb;
alter table bid_pipeline add column if not exists quotes jsonb default '[]'::jsonb;
alter table bid_pipeline add column if not exists created_at timestamptz default now();

-- Firm profile for AI matching
alter table profiles add column if not exists pec_codes text[];
alter table profiles add column if not exists districts text[];
alter table profiles add column if not exists min_value numeric;
alter table profiles add column if not exists max_value numeric;

-- Corrigendum guard: old/new closing dates linked to parent tender
alter table corrigendums add column if not exists old_closing_at timestamptz;
alter table corrigendums add column if not exists new_closing_at timestamptz;
alter table tenders add column if not exists updated_at timestamptz default now();

-- Payment method guard
alter table payment_proofs drop constraint if exists payment_proofs_method_check;
alter table payment_proofs add constraint payment_proofs_method_check
  check(method in ('raast','jazzcash','easypaisa','bank'));

-- Admin write access for AI-parsed tenders / corrigendums / agent logs
drop policy if exists "admin write tenders" on tenders;
drop policy if exists "admin write corrigendums" on corrigendums;
drop policy if exists "admin write logs" on agent_logs;
drop policy if exists "admin write tenders" on tenders;
create policy "admin write tenders" on tenders for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "admin write corrigendums" on corrigendums;
create policy "admin write corrigendums" on corrigendums for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "admin write logs" on agent_logs;
create policy "admin write logs" on agent_logs for all using(public.is_admin()) with check(public.is_admin());

-- Newspaper cutout storage (public read, admin/agent write via service role)
insert into storage.buckets(id,name,public) values('tender-cutouts','tender-cutouts',true)
  on conflict(id) do nothing;

create index if not exists tenders_closing_idx on tenders(closing_at);
create index if not exists tenders_province_idx on tenders(province);
create index if not exists corrigendums_tender_idx on corrigendums(tender_id);
create index if not exists payment_proofs_status_idx on payment_proofs(status);

-- ===== SRS checklist tranche (2027-01-01): Vault / Saved Searches / Admin Ops / Teams =====
-- Re-runnable like the rest of this file. Owner re-runs schema.sql once in
-- Supabase SQL Editor to create these; app works in browser store until then.
create table if not exists compliance_documents(
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  doc_type text not null, title text, reference text,
  issue_date date, expiry_date date,
  file_name text, file_size bigint, storage_path text, note text,
  created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists saved_searches(
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  name text not null, filters jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(), unique(user_id,name));
create table if not exists organizations(
  id uuid primary key default gen_random_uuid(),
  name text not null, owner_id uuid references profiles(id),
  created_at timestamptz default now());
create table if not exists organization_members(
  organization_id uuid references organizations(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text check(role in ('owner','admin','member','billing','content_reviewer')) default 'member',
  created_at timestamptz default now(), primary key(organization_id,user_id));
create table if not exists source_registry(
  id text primary key, name text not null, kind text, url text,
  enabled boolean default false, note text, updated_at timestamptz default now());
create table if not exists moderation_queue(
  id uuid primary key default gen_random_uuid(),
  title text not null, department text, province text, closing_at date,
  source text, note text, status text check(status in ('pending','approved','rejected')) default 'pending',
  submitted_by uuid references profiles(id), reviewed_by uuid references profiles(id),
  reviewed_at timestamptz, created_at timestamptz default now());
create table if not exists coupons(
  id uuid primary key default gen_random_uuid(),
  code text unique not null, percent_off int check(percent_off between 1 and 90),
  active boolean default true, note text, created_at timestamptz default now());
alter table compliance_documents enable row level security;
alter table saved_searches enable row level security;
alter table organizations enable row level security;
alter table organization_members enable row level security;
alter table source_registry enable row level security;
alter table moderation_queue enable row level security;
alter table coupons enable row level security;
drop policy if exists "own vault docs" on compliance_documents;
create policy "own vault docs" on compliance_documents for all
  using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "own saved searches" on saved_searches;
create policy "own saved searches" on saved_searches for all
  using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "org members read" on organizations;
create policy "org members read" on organizations for select
  using(owner_id=auth.uid() or exists(select 1 from organization_members m
    where m.organization_id=id and m.user_id=auth.uid()));
drop policy if exists "org owner write" on organizations;
create policy "org owner write" on organizations for all
  using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "own membership read" on organization_members;
create policy "own membership read" on organization_members for select using(auth.uid()=user_id);
drop policy if exists "admin sources" on source_registry;
create policy "admin sources" on source_registry for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "admin moderation" on moderation_queue;
create policy "admin moderation" on moderation_queue for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "submit lead" on moderation_queue;
create policy "submit lead" on moderation_queue for insert to authenticated with check(submitted_by=auth.uid());
drop policy if exists "admin coupons" on coupons;
create policy "admin coupons" on coupons for all using(public.is_admin()) with check(public.is_admin());
-- Expanded staff roles (SRS §5): billing manager / content reviewer / super admin
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check(role in ('user','subscriber','admin','billing','content_reviewer','super_admin'));
-- Private compliance vault bucket (signed URLs only, own folder)
insert into storage.buckets(id,name,public) values('compliance-vault','compliance-vault',false)
  on conflict(id) do nothing;
drop policy if exists "own vault upload" on storage.objects;
create policy "own vault upload" on storage.objects for insert to authenticated
  with check(bucket_id='compliance-vault' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "own vault read" on storage.objects;
create policy "own vault read" on storage.objects for select to authenticated
  using(bucket_id='compliance-vault' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "own vault delete" on storage.objects;
create policy "own vault delete" on storage.objects for delete to authenticated
  using(bucket_id='compliance-vault' and (storage.foldername(name))[1]=auth.uid()::text);
create index if not exists compliance_expiry_idx on compliance_documents(user_id,expiry_date);
create index if not exists saved_searches_user_idx on saved_searches(user_id);
create index if not exists moderation_status_idx on moderation_queue(status,created_at);

-- ===== SRS tranche 2 (2027-01-01): organizations / canonical / entitlement / OWASP =====
-- Canonical tender record (SRS §3)
alter table tenders add column if not exists nit_number text;
alter table tenders add column if not exists pre_bid_at timestamptz;
alter table tenders add column if not exists published_at timestamptz;
alter table tenders add column if not exists newspaper_name text;
alter table tenders add column if not exists newspaper_edition text;
alter table tenders add column if not exists newspaper_page text;
alter table tenders add column if not exists confidence_score int;
alter table tenders add column if not exists verification_status text default 'pending_review';
alter table tenders add column if not exists duplicate_group_id text;
alter table tenders add column if not exists submission_method text;
alter table tenders drop constraint if exists tenders_confidence_check;
alter table tenders add constraint tenders_confidence_check
  check(confidence_score is null or confidence_score between 0 and 100);
alter table tenders drop constraint if exists tenders_verification_check;
alter table tenders add constraint tenders_verification_check
  check(verification_status in ('verified','pending_review','preview'));
create index if not exists tenders_nit_idx on tenders(nit_number);
create index if not exists tenders_dup_group_idx on tenders(duplicate_group_id);
create index if not exists tenders_verification_idx on tenders(verification_status,closing_at);

-- Organizations: plan + seats + invites + shared Bid Room
alter table organizations add column if not exists plan text default 'pro';
alter table organizations add column if not exists seat_limit int default 5;
alter table organizations add column if not exists updated_at timestamptz default now();
create table if not exists organization_invites(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade,
  email text not null, role text check(role in ('admin','member','billing','content_reviewer')) default 'member',
  status text check(status in ('pending','accepted','revoked')) default 'pending',
  invited_by uuid references profiles(id),
  created_at timestamptz default now(), unique(organization_id,email));
alter table organization_invites enable row level security;
alter table bid_pipeline add column if not exists organization_id uuid references organizations(id);
alter table compliance_documents add column if not exists organization_id uuid references organizations(id);
alter table saved_searches add column if not exists organization_id uuid references organizations(id);

create or replace function public.is_org_member(org uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists(select 1 from public.organization_members
    where organization_id = org and user_id = auth.uid())
    or exists(select 1 from public.organizations where id = org and owner_id = auth.uid())
$$;
create or replace function public.is_org_admin(org uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists(select 1 from public.organizations where id = org and owner_id = auth.uid())
    or exists(select 1 from public.organization_members
      where organization_id = org and user_id = auth.uid() and role in ('owner','admin'))
$$;
drop policy if exists "own membership read" on organization_members;
drop policy if exists "org members read members" on organization_members;
create policy "org members read members" on organization_members for select
  using(public.is_org_member(organization_id));
drop policy if exists "org admins manage members" on organization_members;
create policy "org admins manage members" on organization_members for all
  using(public.is_org_admin(organization_id)) with check(public.is_org_admin(organization_id));
drop policy if exists "org admins manage invites" on organization_invites;
create policy "org admins manage invites" on organization_invites for all
  using(public.is_org_admin(organization_id)) with check(public.is_org_admin(organization_id));
drop policy if exists "org shared pipeline" on bid_pipeline;
create policy "org shared pipeline" on bid_pipeline for all
  using(organization_id is not null and public.is_org_member(organization_id))
  with check(organization_id is not null and public.is_org_member(organization_id));

-- Entitlement (SRS §6): staff, own active/trial subscription, or org seat
-- covered by the organization owner's subscription.
create or replace function public.is_entitled() returns boolean
language sql security definer set search_path = public stable as $$
  select public.is_admin()
    or exists(select 1 from public.profiles
      where id = auth.uid() and role in ('super_admin','billing','content_reviewer'))
    or exists(select 1 from public.subscriptions s where s.user_id = auth.uid()
      and ((s.status = 'trialing' and (s.trial_ends_at is null or s.trial_ends_at > now()))
        or (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))))
    or exists(select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id
      join public.subscriptions s on s.user_id = o.owner_id
      where m.user_id = auth.uid()
        and ((s.status = 'trialing' and (s.trial_ends_at is null or s.trial_ends_at > now()))
          or (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))))
$$;
-- Full tender rows (with cost/CDR/fee/cutout) only for entitled readers.
drop policy if exists "read tenders" on tenders;
drop policy if exists "entitled read tenders" on tenders;
create policy "entitled read tenders" on tenders for select using(public.is_entitled());
-- Public/basic view: same record minus every gated financial field.
create or replace view public.tender_public as
  select id, source, province, district, department, title, title_urdu,
    category, pec_category, pec_codes, closing_at, opening_at, status, scope,
    nit_number, pre_bid_at, published_at, newspaper_name, newspaper_edition,
    newspaper_page, confidence_score, verification_status, duplicate_group_id,
    submission_method, is_sample, created_at, updated_at
  from public.tenders;
grant select on public.tender_public to anon, authenticated;

-- ===== SRS tranche 3 (2027-01-01): invite tokens / Google OAuth / MFA =====
-- Invite acceptance: only the SHA-256 token hash is stored (7-day expiry).
alter table organization_invites add column if not exists token_hash text;
alter table organization_invites add column if not exists expires_at timestamptz;
alter table organization_invites add column if not exists accepted_at timestamptz;
alter table organization_invites add column if not exists accepted_by uuid references profiles(id);
create unique index if not exists org_invites_token_idx
  on organization_invites(token_hash) where token_hash is not null;
create index if not exists org_invites_email_idx on organization_invites(lower(email),status);
-- Google OAuth + TOTP MFA are Supabase Auth features (no tables needed):
-- enable Google in Authentication > Providers and MFA in
-- Authentication > Multi-Factor; see supabase/AUTH-SETUP.md.

-- ===== SRS tranche 4 (2027-01-01): tracking / agent controls / plan config =====
create table if not exists tracked_organizations(
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id), name text not null,
  kind text check(kind in ('department','organization')) default 'organization',
  province text, alerts boolean default true, created_at timestamptz default now(),
  unique(user_id,name));
create table if not exists agent_controls(
  agent text primary key, enabled boolean default true, note text,
  updated_by uuid references profiles(id), updated_at timestamptz default now());
create table if not exists plan_config(
  plan text primary key, name text, monthly numeric, annual_monthly numeric,
  active boolean default true,
  updated_by uuid references profiles(id), updated_at timestamptz default now());
alter table tracked_organizations enable row level security;
alter table agent_controls enable row level security;
alter table plan_config enable row level security;
drop policy if exists "own tracked organizations" on tracked_organizations;
create policy "own tracked organizations" on tracked_organizations for all
  using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "admin agent controls" on agent_controls;
create policy "admin agent controls" on agent_controls for all
  using(public.is_admin()) with check(public.is_admin());
drop policy if exists "read plan config" on plan_config;
create policy "read plan config" on plan_config for select using(true);
drop policy if exists "admin plan config" on plan_config;
create policy "admin plan config" on plan_config for all
  using(public.is_admin()) with check(public.is_admin());
insert into agent_controls(agent,enabled,note) values
  ('portal_scout',true,'PPRA/EPADS listing fetch'),
  ('epaper_cropper',true,'Newspaper page capture'),
  ('civil_analyst',true,'Gemini extraction'),
  ('client_concierge',true,'Digest / alerts')
on conflict (agent) do nothing;
insert into plan_config(plan,name,monthly,annual_monthly,active) values
  ('starter','Starter',2999,2399,true),
  ('pro','Pro Contractor',5999,4799,true),
  ('enterprise','Enterprise',14999,11999,true)
on conflict (plan) do nothing;

-- ===== SRS tranche 5 (2027-01-01): plan_config live / tracked alerts /
-- duplicate merge / award results =====
-- Notifications gain dedupe + kind + link for tracked-organization alerts.
alter table notifications add column if not exists kind text;
alter table notifications add column if not exists dedupe_key text;
alter table notifications add column if not exists href text;
create unique index if not exists notifications_dedupe_idx
  on notifications(user_id,dedupe_key) where dedupe_key is not null;
create index if not exists notifications_user_read_idx
  on notifications(user_id,read,created_at desc);

-- Moderation queue: merged duplicates stay for audit, never deleted.
alter table moderation_queue drop constraint if exists moderation_queue_status_check;
alter table moderation_queue add constraint moderation_queue_status_check
  check(status in ('pending','approved','rejected','merged'));
alter table moderation_queue add column if not exists merged_into_id uuid
  references moderation_queue(id);
alter table moderation_queue add column if not exists duplicate_group_id text;
create index if not exists moderation_dup_idx on moderation_queue(duplicate_group_id);

-- Award / result records: winner + amount only from a cited official
-- notice; verified=false rows are admin-only until sourced.
create table if not exists award_results(
  id uuid primary key default gen_random_uuid(),
  tender_id text references tenders(id),
  tender_title text not null, department text,
  status text check(status in ('Result awaited','Under evaluation','Awarded','Cancelled','Re-tendered'))
    default 'Result awaited',
  winner text, amount numeric, awarded_on date,
  source_url text, note text, verified boolean default false,
  entered_by uuid references profiles(id),
  created_at timestamptz default now(), updated_at timestamptz default now());
alter table award_results enable row level security;
drop policy if exists "admin award results" on award_results;
create policy "admin award results" on award_results for all
  using(public.is_admin()) with check(public.is_admin());
drop policy if exists "read verified awards" on award_results;
create policy "read verified awards" on award_results for select
  using(verified = true and source_url is not null);
create index if not exists award_results_dept_idx on award_results(department,status);
create index if not exists award_results_tender_idx on award_results(tender_id);

-- plan_config stays public-read (pricing page) + admin-write; seeded
-- placeholders in tranche 4 remain until the owner confirms final pricing.

-- ===== SRS tranche 6 (2027-01-01): award surface / duplicate vs live /
-- saved-search alerts / quiet hours + frequency / takedown workflow =====
-- Quiet hours + frequency on alert preferences (Asia/Karachi).
alter table alert_preferences add column if not exists quiet_enabled boolean default false;
alter table alert_preferences add column if not exists quiet_start time default '22:00';
alter table alert_preferences add column if not exists quiet_end time default '07:00';
alter table alert_preferences add column if not exists frequency text default 'instant';
alter table alert_preferences drop constraint if exists alert_preferences_frequency_check;
alter table alert_preferences add constraint alert_preferences_frequency_check
  check(frequency in ('instant','daily','weekly'));
alter table alert_preferences add column if not exists timezone text default 'Asia/Karachi';
alter table alert_preferences add column if not exists last_alert_batch_at timestamptz;

-- Saved-search alert generation: baseline tender ids captured when alerts
-- are enabled; new matches beyond the baseline become notifications.
alter table saved_searches add column if not exists alerts_enabled boolean default false;
alter table saved_searches add column if not exists baseline_tender_ids text[] default '{}';
alter table saved_searches add column if not exists last_checked_at timestamptz;
create index if not exists saved_searches_alerts_idx
  on saved_searches(user_id) where alerts_enabled = true;

-- Duplicate detection against live tenders: queue item marked merged into
-- a published tender (label keeps preview ids like TP-001 for audit).
alter table moderation_queue add column if not exists duplicate_of_tender_id text
  references tenders(id);
alter table moderation_queue add column if not exists duplicate_of_label text;

-- Award surface: tender_ref links an award row to the tender drawer
-- (preview id / NIT number) before live tender UUIDs exist.
alter table award_results add column if not exists tender_ref text;
create index if not exists award_results_ref_idx on award_results(tender_ref);

-- Takedown / correction workflow: public requests, admin review only —
-- a listing is never auto-removed by a request.
create table if not exists takedown_requests(
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  requester_name text not null, requester_email text not null,
  organization text, tender_ref text, tender_title text not null,
  tender_url text, reason text not null, details text not null,
  evidence_url text,
  status text check(status in ('received','under_review','actioned','rejected'))
    default 'received',
  admin_note text, submitted_by uuid references profiles(id),
  reviewed_by uuid references profiles(id), reviewed_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now());
alter table takedown_requests enable row level security;
drop policy if exists "admin takedown requests" on takedown_requests;
create policy "admin takedown requests" on takedown_requests for all
  using(public.is_admin()) with check(public.is_admin());
drop policy if exists "submit takedown" on takedown_requests;
create policy "submit takedown" on takedown_requests for insert to authenticated
  with check(submitted_by = auth.uid() and status = 'received');
drop policy if exists "own takedown requests" on takedown_requests;
create policy "own takedown requests" on takedown_requests for select
  using(submitted_by = auth.uid());
create index if not exists takedown_status_idx
  on takedown_requests(status, created_at desc);
create index if not exists takedown_tender_idx on takedown_requests(tender_ref);

-- Tranche 7: PEC category limits (admin-entered from official PEC list
-- with source; no limit values are seeded/invented) + takedown lookup
-- uses existing reference/requester_email columns via the API route.
create table if not exists pec_category_limits(
  category text primary key check(category in ('C-A','C-B','C-1','C-2','C-3','C-4','C-5','C-6')),
  limit_pkr numeric check(limit_pkr is null or limit_pkr > 0),
  no_limit boolean default false,
  source_url text, effective_from date, note text,
  updated_by uuid references profiles(id),
  created_at timestamptz default now(), updated_at timestamptz default now());
alter table pec_category_limits enable row level security;
drop policy if exists "admin pec limits" on pec_category_limits;
create policy "admin pec limits" on pec_category_limits for all
  using(public.is_admin()) with check(public.is_admin());
drop policy if exists "read pec limits" on pec_category_limits;
create policy "read pec limits" on pec_category_limits for select using(true);
create index if not exists takedown_lookup_idx
  on takedown_requests(reference, lower(requester_email));

-- Tranche 8: PEC specialization codes (admin-entered from official PEC
-- list with source; no code names are seeded/invented). Award analytics
-- CSV, digest copy/share, duplicate-group filter and takedown SLA ageing
-- are client-side over existing tables — no schema change needed.
create table if not exists pec_codes(
  code text primary key,
  name text, description text,
  source_url text, effective_from date, note text,
  updated_by uuid references profiles(id),
  created_at timestamptz default now(), updated_at timestamptz default now());
alter table pec_codes enable row level security;
drop policy if exists "admin pec codes" on pec_codes;
create policy "admin pec codes" on pec_codes for all
  using(public.is_admin()) with check(public.is_admin());
drop policy if exists "read pec codes" on pec_codes;
create policy "read pec codes" on pec_codes for select using(true);

-- Tranche 11: PEC verified-entry audit log, duplicate-group history,
-- award province. Digest snooze + SLA copy reminder are client-side.
alter table award_results add column if not exists province text;
create table if not exists pec_entry_audit(
  id uuid primary key default gen_random_uuid(),
  kind text check(kind in ('limit','code')),
  entry_key text, field text, before_value text, after_value text,
  verified_after boolean default false,
  entered_by uuid references profiles(id),
  created_at timestamptz default now());
alter table pec_entry_audit enable row level security;
drop policy if exists "admin pec audit" on pec_entry_audit;
create policy "admin pec audit" on pec_entry_audit for all
  using(public.is_admin()) with check(public.is_admin());
create index if not exists pec_entry_audit_created_idx
  on pec_entry_audit(created_at desc);
create table if not exists duplicate_group_history(
  id uuid primary key default gen_random_uuid(),
  action text, group_id text, previous_group_id text,
  tender_ids text[] default '{}', note text,
  entered_by uuid references profiles(id),
  created_at timestamptz default now());
alter table duplicate_group_history enable row level security;
drop policy if exists "admin dup group history" on duplicate_group_history;
create policy "admin dup group history" on duplicate_group_history for all
  using(public.is_admin()) with check(public.is_admin());
create index if not exists dup_group_history_created_idx
  on duplicate_group_history(created_at desc);

-- ===== First real source (2027-01-01): Punjab PPRA public listings =====
-- Owner decision: proceed without permission because verification found no
-- published permission and no explicit prohibition. No permission is claimed.
-- Portal Scout auto-publishes factual official-source metadata to tenders
-- and stores an approved moderation_queue audit record. Re-runnable.
alter table moderation_queue add column if not exists district text;
alter table moderation_queue add column if not exists category text;
alter table moderation_queue add column if not exists opening_at timestamptz;
alter table moderation_queue add column if not exists published_at timestamptz;
alter table moderation_queue add column if not exists source_url text;
alter table moderation_queue add column if not exists external_id text;
alter table moderation_queue add column if not exists verification_status text default 'pending_review';
alter table moderation_queue add column if not exists confidence_score int;
alter table moderation_queue add column if not exists raw_metadata jsonb default '{}'::jsonb;
alter table moderation_queue add column if not exists published_tender_id text references tenders(id);
alter table moderation_queue add column if not exists updated_at timestamptz default now();
alter table moderation_queue drop constraint if exists moderation_verification_check;
alter table moderation_queue add constraint moderation_verification_check
  check(verification_status in ('verified','pending_review','preview'));
alter table moderation_queue drop constraint if exists moderation_confidence_check;
alter table moderation_queue add constraint moderation_confidence_check
  check(confidence_score is null or confidence_score between 0 and 100);
-- Full (non-partial) unique index: PostgREST on_conflict=source,external_id
-- cannot infer a partial index (Postgres 42P10). NULL external_id rows
-- (manual/public leads) remain distinct and are never deduplicated.
create unique index if not exists moderation_source_external_idx
  on moderation_queue(source,external_id);
create unique index if not exists moderation_source_url_idx
  on moderation_queue(source,source_url) where source_url is not null and external_id is null;
create index if not exists moderation_pending_source_idx
  on moderation_queue(status,source,created_at desc);
alter table tenders add column if not exists source_external_id text;
create unique index if not exists tenders_source_external_idx
  on tenders(source,source_external_id) where source_external_id is not null;
create index if not exists tenders_raw_url_idx on tenders(raw_url);
insert into source_registry(id,name,kind,url,enabled,note) values
  ('src-punjab-ppra','Punjab PPRA','Portal','http://eproc.punjab.gov.pk/ActiveTenders.aspx',true,
   'Owner decision 2027-01-01: proceed without permission; no permission or explicit prohibition found. Public metadata only, attribution/original link, one listing request per run, auto-publish with approved audit record; admin can remove later. Workflow run #1 timed out from GitHub Actions and stored 0 rows; source remains scheduled first.'),
  ('src-federal-ppra-epads','Federal PPRA EPADS','Portal','https://epads.gov.pk/',true,
   'Official public Open Opportunities (Procurements) listing verified 2027-01-01. Fallback/additional source after Punjab PPRA: one capped listing request per run, max 100 rows, public metadata only, Federal jurisdiction with province null unless stated, attribution/original link, no contact data, auto-publish with approved audit record; admin can remove later. No permission is claimed.')
on conflict(id) do update set name=excluded.name,kind=excluded.kind,url=excluded.url,
  enabled=excluded.enabled,note=excluded.note,updated_at=now();

-- ===== SRS remaining-requirements tranche (2027-01-01) =====
-- Official PEC seeds: limits from PEC Pakistani firms page (million Rs
-- converted to PKR); codes from Registration Policy Annex-E1 amended
-- up to 2024-06-28. Insert-only so admin updates are never overwritten.
insert into pec_category_limits(category,limit_pkr,no_limit,source_url,effective_from,note) values
  ('C-A',null,true,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit of construction cost of project; checked 2027-01-01.'),
  ('C-B',4000000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 4000 million Rs; checked 2027-01-01.'),
  ('C-1',2500000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 2500 million Rs; checked 2027-01-01.'),
  ('C-2',1000000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 1000 million Rs; checked 2027-01-01.'),
  ('C-3',500000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 500 million Rs; checked 2027-01-01.'),
  ('C-4',200000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 200 million Rs; checked 2027-01-01.')
on conflict(category) do nothing;
insert into pec_category_limits(category,limit_pkr,no_limit,source_url,effective_from,note) values
  ('C-5',65000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 65 million Rs; checked 2027-01-01.'),
  ('C-6',25000000,false,'https://www.pec.org.pk/firm-registration/pakistani-constructor-operator-firms/pakistani-firms-fee/',null,'Official PEC limit: up to 25 million Rs; checked 2027-01-01.')
on conflict(category) do nothing;
-- Reconcile live drift: older pec_codes had NOT NULL title and a
-- CE-00 style check. Official codes are CE01/BC01/ME01/EE01.
alter table pec_codes add column if not exists title text;
do $$ declare c record; begin
  for c in select conname from pg_constraint
    where conrelid='public.pec_codes'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%CE-%'
  loop execute format('alter table pec_codes drop constraint %I',c.conname); end loop;
end $$;
alter table pec_codes drop constraint if exists pec_codes_code_format_check;
alter table pec_codes add constraint pec_codes_code_format_check
  check(code ~ '^(CE|BC|ME|EE)[0-9]{2}$');
insert into pec_codes(code,name,title,description,source_url,effective_from,note) values
  ('CE01','Road and Pavement, Drainage & Retaining Structure, Signcraft Installation','Road and Pavement, Drainage & Retaining Structure, Signcraft Installation','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE02','Bridge Structures, Piling','Bridge Structures, Piling','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE03','Marine Structures, Dredging, Underwater Works','Marine Structures, Dredging, Underwater Works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE04','Dams/Water Retaining Structures, Irrigation & Flood Control Systems','Dams/Water Retaining Structures, Irrigation & Flood Control Systems','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE05','Offshore Works','Offshore Works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE06','Tunneling and Underpinning','Tunneling and Underpinning','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE07','Railways Tracks','Railways Tracks','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE08','Oil and Gas Pipe Lines','Oil and Gas Pipe Lines','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE09','Sewerage Works and Water Supply','Sewerage Works and Water Supply','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE10','General Civil Engineering Works','General Civil Engineering Works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('CE11','Any work not covered in the above description of works','Any work not covered in the above description of works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('BC01','Prefabricated Buildings and Steel Framed Buildings and Industrial Plants','Prefabricated Buildings and Steel Framed Buildings and Industrial Plants','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('BC02','Restoration and Conservation','Restoration and Conservation','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('BC03','High Rise Buildings (Ground plus 04 Storeys)','High Rise Buildings (Ground plus 04 Storeys)','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('BC04','Any work not covered in the above description of works','Any work not covered in the above description of works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME01','HVAC','HVAC','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME02','Fire Prevention and Protection System','Fire Prevention and Protection System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME03','Lifts and Escalators, Compressor Generators','Lifts and Escalators, Compressor Generators','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME04','Building Automation System','Building Automation System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME05','Workshop, Mill, Quarry System','Workshop, Mill, Quarry System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME06','Specialized Fabrication and Treatment','Specialized Fabrication and Treatment','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('ME07','Any work not covered in the above description of works','Any work not covered in the above description of works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE01','Sound System','Sound System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE02','Security, Safety Surveillance System','Security, Safety Surveillance System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE03','Building Automation System and Energy Generation System','Building Automation System and Energy Generation System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE04','Low Voltage Installation','Low Voltage Installation','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE05','High Voltage Installation','High Voltage Installation','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE06','Specialized Lighting System','Specialized Lighting System','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE07','Telecommunication Installation','Telecommunication Installation','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE08','External Telecommunication Works','External Telecommunication Works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE09','IT & Software Engineering','IT & Software Engineering','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE10','Miscellaneous Specialized Electrical Works','Miscellaneous Specialized Electrical Works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.'),
  ('EE11','Any work not covered in the above description of works','Any work not covered in the above description of works','','https://www.pec.org.pk/wp-content/uploads/2024/09/Updated-Registration-Policy-July-30-2024.pdf','2024-06-28','PEC Registration Policy 2017 Annex-E1; checked 2027-01-01.')
on conflict(code) do nothing;

-- Explicit delivery opt-ins + idempotent delivery audit (SRS §8).
alter table alert_preferences add column if not exists email_opt_in boolean default false;
alter table alert_preferences add column if not exists whatsapp_opt_in boolean default false;
alter table alert_preferences add column if not exists email_opted_at timestamptz;
alter table alert_preferences add column if not exists whatsapp_opted_at timestamptz;
alter table alert_preferences add column if not exists last_digest_sent_at timestamptz;
alter table alert_preferences add column if not exists last_whatsapp_sent_at timestamptz;
create table if not exists delivery_events(
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id), channel text check(channel in ('email','whatsapp')),
  dedupe_key text unique not null, status text check(status in ('pending','sent','failed','skipped')) default 'pending',
  provider_id text, error text, created_at timestamptz default now(), updated_at timestamptz default now());
alter table delivery_events enable row level security;
drop policy if exists "own delivery events" on delivery_events;
create policy "own delivery events" on delivery_events for select using(auth.uid()=user_id);
drop policy if exists "admin delivery events" on delivery_events;
create policy "admin delivery events" on delivery_events for select using(public.is_admin());
create index if not exists delivery_events_user_idx on delivery_events(user_id,created_at desc);

-- Automated gateway webhook idempotency (SRS Phase 2). Merchant
-- credentials remain owner-only; no gateway is claimed live.
create table if not exists payment_gateway_events(
  id uuid primary key default gen_random_uuid(),
  provider text check(provider in ('jazzcash','easypaisa')),
  event_id text not null, reference text, user_id uuid references profiles(id),
  plan text, billing_cycle text, amount numeric, status text,
  raw_payload jsonb default '{}'::jsonb, processed_at timestamptz,
  created_at timestamptz default now(), unique(provider,event_id));
alter table payment_gateway_events enable row level security;
drop policy if exists "admin gateway events" on payment_gateway_events;
create policy "admin gateway events" on payment_gateway_events for select using(public.is_admin());
alter table subscriptions add column if not exists billing_cycle text;
alter table subscriptions add column if not exists gateway_provider text;
alter table subscriptions add column if not exists gateway_reference text;

-- E-paper sources stay disabled: Dawn/Express terms prohibit
-- republication without written permission; Jang/Nawaiwaqt permission
-- was not verified. Registry records official entry points + terms state.
insert into source_registry(id,name,kind,url,enabled,note) values
  ('src-jang-epaper','Jang e-paper','E-paper','https://jang.com.pk/',false,'Official Jang site. Automated collection/republication permission not verified; enable only after publisher terms/permission and EPAPER_TERMS_CONFIRMED=1.'),
  ('src-dawn-epaper','Dawn e-paper','E-paper','https://epaper.dawn.com/',false,'Dawn terms prohibit copying/republication except personal non-commercial use without prior written permission. Disabled until written permission.'),
  ('src-nawaiwaqt-epaper','Nawaiwaqt e-paper','E-paper','https://www.nawaiwaqt.com.pk/',false,'Official Nawaiwaqt site. Automated collection/republication permission not verified; enable only after publisher terms/permission and EPAPER_TERMS_CONFIRMED=1.'),
  ('src-express-epaper','Express e-paper','E-paper','https://www.express.com.pk/',false,'Express pages state material may not be published, broadcast, rewritten, redistributed or derived from. Disabled until written permission.')
on conflict(id) do update set name=excluded.name,kind=excluded.kind,url=excluded.url,enabled=false,note=excluded.note,updated_at=now();
-- Newspaper pages are private proof, never a public bucket.
insert into storage.buckets(id,name,public) values('tender-cutouts','tender-cutouts',false)
  on conflict(id) do update set public=false;


-- ===== EPADS audit upsert fix (2027-01-01) =====
-- Run #2 auto-published 100 EPADS tenders but moderation_queue audit rows
-- failed with Postgres 42P10: ON CONFLICT (source,external_id) cannot infer
-- the partial unique index. Replace it with a full unique constraint.
-- Manual/public leads keep external_id NULL; Postgres treats NULLs as
-- distinct, so multiple manual leads are preserved. Admin-rejected rows
-- keep their (source,external_id) and Portal Scout still skips them, so
-- removed tenders are not resurrected.
drop index if exists moderation_source_external_idx;
do $$ begin
  alter table moderation_queue
    add constraint moderation_source_external_key unique(source,external_id);
exception when duplicate_object then null;
end $$;
