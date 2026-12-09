-- 010: estrazione finale (premi rari). Un premio-biglietto in ruota = una voce nell'urna.
create table if not exists draws (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  prize_name text not null,
  description text,
  draw_at timestamptz,
  status text not null default 'open' check (status in ('open','done')),
  winner_user_id uuid references users(id) on delete set null,
  winner_ticket_code text,
  winner_label text,
  tickets_at_draw int,
  drawn_at timestamptz,
  created_at timestamptz default now()
);
alter table prizes add column if not exists draw_id uuid references draws(id) on delete set null;
create index if not exists idx_prizes_draw on prizes(draw_id);
