-- 007: configurazione ruota per azienda
-- Esegui nel SQL Editor di Supabase. Idempotente.

alter table prizes
  add column if not exists quantity int,                -- null = illimitato
  add column if not exists available_from date,         -- null = subito
  add column if not exists available_until date;        -- null = senza fine

alter table companies
  add column if not exists wheel_active boolean not null default true,
  add column if not exists lose_chance int not null default 0 check (lose_chance between 0 and 90), -- % di "non vinci"
  add column if not exists win_message text,
  add column if not exists lose_message text;
