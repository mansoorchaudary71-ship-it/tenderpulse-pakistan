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
create policy "own profile" on profiles for all using(auth.uid()=id) with check(auth.uid()=id);
create policy "own subs" on subscriptions for select using(auth.uid()=user_id);
create policy "own payments" on payment_proofs for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
-- Public may read basic tender rows; gate cost/CDR in API/view for non-subscribers in production.
create policy "read tenders" on tenders for select using(true);
create policy "read corrigendums" on corrigendums for select using(true);
create policy "own pipeline" on bid_pipeline for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "own alerts" on alert_preferences for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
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
create policy "admin read profiles" on profiles for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));
create policy "admin read payments" on payment_proofs for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));
create policy "admin read subs" on subscriptions for select
  using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));

-- Private receipt storage
insert into storage.buckets(id,name,public) values('payment-receipts','payment-receipts',false)
  on conflict(id) do nothing;
create policy "own receipt upload" on storage.objects for insert to authenticated
  with check(bucket_id='payment-receipts' and (storage.foldername(name))[1]=auth.uid()::text);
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
create policy "own tickets" on support_tickets for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "own notifications" on notifications for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "admin read tickets" on support_tickets for select using(exists(select 1 from profiles p where p.id=auth.uid() and p.role='admin'));
