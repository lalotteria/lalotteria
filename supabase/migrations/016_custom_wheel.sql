-- 016: pacchetto "Ruota Personalizzata" (a pagamento) e richieste di sblocco dei partner
alter table collaborations add column if not exists custom_wheel boolean not null default false;
alter table collaborations add column if not exists custom_wheel_fee numeric;

create table if not exists wheel_unlock_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  requested_by uuid,
  contact text,
  message text,
  status text not null default 'pending' check (status in ('pending','handled')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid
);
create index if not exists wheel_unlock_requests_company_idx on wheel_unlock_requests(company_id, status);
alter table wheel_unlock_requests enable row level security;
