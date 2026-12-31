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
