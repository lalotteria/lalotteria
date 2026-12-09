-- 008: ruota per categoria — fasce di valore, contatori atomici, impostazioni globali
-- Esegui nel SQL Editor di Supabase DOPO 007. Idempotente.

-- Fascia di valore del premio (1 = piccolo sconto ... 4 = premium), assegnata dall'admin
alter table prizes
  add column if not exists tier smallint not null default 1 check (tier between 1 and 4),
  add column if not exists won_count int not null default 0;

-- Allinea il contatore alle vincite già registrate
update prizes p
set won_count = coalesce(c.n, 0)
from (select prize_id, count(*)::int as n from user_premi group by prize_id) c
where c.prize_id = p.id;

-- Vincite per premio per giorno (UTC): serve al budget giornaliero senza contare ogni volta le righe
create table if not exists prize_day_stats (
  prize_id uuid not null references prizes(id) on delete cascade,
  day date not null,
  wins int not null default 0,
  primary key (prize_id, day)
);

-- Prenota un esemplare del premio in modo atomico (rispetta la quantità). true = prenotato.
create or replace function claim_prize_unit(p_prize uuid) returns boolean
language plpgsql as $$
declare n int;
begin
  update prizes set won_count = won_count + 1
  where id = p_prize and (quantity is null or won_count < quantity);
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  insert into prize_day_stats (prize_id, day, wins)
  values (p_prize, (now() at time zone 'utc')::date, 1)
  on conflict (prize_id, day) do update set wins = prize_day_stats.wins + 1;
  return true;
end $$;

-- Annulla una prenotazione (giro fallito dopo l'estrazione)
create or replace function release_prize_unit(p_prize uuid) returns void
language plpgsql as $$
begin
  update prizes set won_count = greatest(won_count - 1, 0) where id = p_prize;
  update prize_day_stats set wins = greatest(wins - 1, 0)
  where prize_id = p_prize and day = (now() at time zone 'utc')::date;
end $$;

-- Impostazioni globali della ruota (una sola riga)
create table if not exists wheel_settings (
  id int primary key default 1 check (id = 1),
  tier_caps jsonb not null default '{"1":0.30,"2":0.10,"3":0.04,"4":0.01}',
  min_companies int not null default 5,
  max_companies int not null default 10,
  min_prizes int not null default 5,
  max_prizes int not null default 10,
  enforce_limits boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into wheel_settings (id) values (1) on conflict (id) do nothing;
