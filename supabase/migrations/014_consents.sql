-- 014: prova dell'accettazione di termini e privacy all'iscrizione
-- Esegui nel SQL Editor di Supabase DOPO 013. Idempotente.
alter table users add column if not exists terms_accepted_at timestamptz;
alter table users add column if not exists privacy_version text;
