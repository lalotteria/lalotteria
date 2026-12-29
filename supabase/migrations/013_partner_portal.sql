-- 013: profilo azienda completo + dati di contatto dei giocatori (per il portale partner)
-- Esegui nel SQL Editor di Supabase DOPO 012. Idempotente.

-- Profilo azienda modificabile dal partner
alter table companies add column if not exists legal_name text;
alter table companies add column if not exists vat_number text;
alter table companies add column if not exists address text;
alter table companies add column if not exists postal_code text;
alter table companies add column if not exists province text;
alter table companies add column if not exists phone text;
alter table companies add column if not exists whatsapp text;
alter table companies add column if not exists public_email text;
alter table companies add column if not exists facebook text;
alter table companies add column if not exists tiktok text;
alter table companies add column if not exists opening_hours text;

-- Dati del giocatore utili all'azienda che gli assegna un premio
alter table users add column if not exists city text;
alter table users add column if not exists birth_date date;
-- Consenso a essere contattato dalle aziende di cui si vince un premio (privacy policy)
alter table users add column if not exists partner_contact_consent boolean not null default false;
alter table users add column if not exists consent_at timestamptz;

-- Come è stato gestito il premio da parte dell'azienda
alter table user_premi add column if not exists redeemed_at timestamptz;
alter table user_premi add column if not exists partner_note text;

create index if not exists user_premi_company_idx on user_premi(company_id, won_at desc);
