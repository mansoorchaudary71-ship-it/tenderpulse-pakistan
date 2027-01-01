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
