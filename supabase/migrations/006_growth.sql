-- La Lotteria — Fase 2: referral / spin gratuita, dati utente per esportazione, vetrina programmabile
-- Esegui nel SQL Editor di Supabase. Idempotente.

-- 1. UTENTI: anagrafica, consensi, referral
alter table users add column if not exists cognome text;
alter table users add column if not exists phone text;
alter table users add column if not exists marketing_consent boolean not null default false;
alter table users add column if not exists referral_code text;
alter table users add column if not exists referred_by uuid references users(id) on delete set null;
alter table users add column if not exists bonus_spins int not null default 0;      -- spin gratuite disponibili
alter table users add column if not exists referral_rewarded int not null default 0; -- premi referral già assegnati

create unique index if not exists users_referral_code_key on users (referral_code);
create index if not exists users_referred_by_idx on users (referred_by);

-- codice referral per gli utenti già esistenti
update users
set referral_code = upper(substr(md5(random()::text || id::text), 1, 8))
where referral_code is null;

-- 2. VETRINA: 4 posizioni, ognuna programmabile per periodo
create table if not exists vetrina_slots (
  id uuid primary key default gen_random_uuid(),
  position smallint not null check (position between 1 and 4),
  company_id uuid not null references companies(id) on delete cascade,
  starts_at date,             -- null = da subito
  ends_at date,               -- null = senza scadenza
  note text,                  -- es. "Vetrina Premium 30 giorni"
  created_at timestamptz default now()
);
create index if not exists vetrina_slots_position_idx on vetrina_slots (position, starts_at, ends_at);
