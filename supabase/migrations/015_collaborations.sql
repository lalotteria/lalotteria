-- 015: gestione della collaborazione (solo admin) — tipo di accordo e regole dei codici premio
create table if not exists collaborations (
  company_id uuid primary key references companies(id) on delete cascade,
  contract_type text not null default 'collaborazione'
    check (contract_type in ('apparizione','collaborazione','sponsor','scambio')),
  -- codice di convalida (unico per ogni vincita): come viene scritto
  code_prefix text not null default 'LOT',
  code_style text not null default 'random' check (code_style in ('random','sequential')),
  code_length int not null default 8 check (code_length between 4 and 16),
  code_group int not null default 4 check (code_group between 0 and 8),
  serial_pad int not null default 5 check (serial_pad between 3 and 10),
  serial_next bigint not null default 1,
  ttl_days int not null default 30 check (ttl_days between 1 and 730),
  -- codice sconto da usare nello shop del partner
  coupon_mode text not null default 'none' check (coupon_mode in ('none','fixed','list')),
  fixed_coupon text,
  notes text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

-- elenco dei codici sconto caricati dall'admin (uno per vincita)
create table if not exists collaboration_coupons (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  code text not null,
  assigned_win_id uuid,
  assigned_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, code)
);
create index if not exists collab_coupons_free_idx on collaboration_coupons(company_id) where assigned_win_id is null;

-- registro delle modifiche alle regole
create table if not exists collaboration_log (
  id bigserial primary key,
  company_id uuid not null references companies(id) on delete cascade,
  actor_id uuid,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists collab_log_company_idx on collaboration_log(company_id, created_at desc);

-- il codice sconto assegnato a una vincita (il campo "code" resta il codice di convalida unico)
alter table user_premi add column if not exists coupon_code text;

alter table collaborations enable row level security;
alter table collaboration_coupons enable row level security;
alter table collaboration_log enable row level security;
