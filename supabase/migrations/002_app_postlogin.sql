-- La Lotteria — Fase 2: app post-login
-- Idempotente: si può rilanciare

-- 1. Colonne extra per le aziende
alter table companies add column if not exists description text;
alter table companies add column if not exists website text;
alter table companies add column if not exists instagram text;
alter table companies add column if not exists logo_url text;
alter table companies add column if not exists color text;

-- 2. Premi: aggiungere nome e peso
alter table prizes add column if not exists name text;
alter table prizes add column if not exists weight int not null default 1;

-- 3. Daily spin limit: 1 spin/giorno per utente
create table if not exists user_daily_spins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  spin_date date not null,
  spin_count int not null default 0,
  last_spin_at timestamptz
);
create unique index if not exists user_daily_spins_user_date on user_daily_spins (user_id, spin_date);

-- 4. Premi vinti dall'utente
create table if not exists user_premi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  prize_id uuid not null references prizes(id) on delete cascade,
  company_id uuid not null references companies(id) on delete cascade,
  code text not null unique,
  won_at timestamptz default now(),
  expires_at timestamptz,
  used boolean default false
);

-- 5. Leaderboard views
create or replace view leaderboard_premi as
select 
  u.id,
  u.nome,
  count(*) as premi_vinti,
  max(up.won_at) as last_won
from users u
left join user_premi up on u.id = up.user_id
group by u.id
order by premi_vinti desc
limit 5;

create or replace view leaderboard_spin as
select 
  u.id,
  u.nome,
  sum(uds.spin_count) as spin_totali
from users u
left join user_daily_spins uds on u.id = uds.user_id
group by u.id
order by spin_totali desc
limit 5;

-- 6. Inserisci dati di esempio
insert into companies (name, slug, description, website, instagram, color) values
('Pizzeria Da Mario', 'mario', 'La miglior pizza della città', 'https://mario.it', '@mario_pizza', '#67b369'),
('Bar Centrale', 'centrale', 'Aperitivi e cocktail', 'https://centrale.it', '@bar_centrale', '#ffc01c'),
('Palestra FitZone', 'fitzone', 'Palestra moderna con piscina', 'https://fitzone.it', '@fitzone_gym', '#1771bd'),
('Ottica Visione', 'visione', 'Occhiali di lusso', 'https://visione.it', '@ottica_visione', '#fb621f'),
('Ristorante La Tavola', 'tavola', 'Cucina italiana autentica', 'https://tavola.it', '@ristorante_tavola', '#67b369'),
('Estetica Bellezza', 'bellezza', 'Trattamenti e massaggi', 'https://bellezza.it', '@estetica_bellezza', '#ffc01c')
on conflict do nothing;

insert into prizes (company_id, label, weight, is_active) 
select company_id, label, weight, true from (
  select (select id from companies where slug='mario'), '25% sconto pizza', 3
  union all select (select id from companies where slug='mario'), '1 pizza gratis', 1
  union all select (select id from companies where slug='mario'), '50% sconto bevande', 2
  union all select (select id from companies where slug='mario'), 'Cena per 2', 1
  union all select (select id from companies where slug='centrale'), '30€ di sconto', 2
  union all select (select id from companies where slug='centrale'), 'Aperitivo omaggio', 1
  union all select (select id from companies where slug='centrale'), '2 cocktail al prezzo di 1', 2
  union all select (select id from companies where slug='centrale'), 'Bottiglia di spumante', 1
  union all select (select id from companies where slug='fitzone'), '3 mesi gratis', 1
  union all select (select id from companies where slug='fitzone'), 'Personal trainer sessione', 2
  union all select (select id from companies where slug='fitzone'), '50% abbonamento annuale', 1
  union all select (select id from companies where slug='fitzone'), 'Accesso piscina illimitato', 2
) as t(company_id, label, weight)
on conflict do nothing;
