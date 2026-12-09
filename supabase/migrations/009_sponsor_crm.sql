-- 009: scheda sponsor (CRM) sulle aziende
alter table companies add column if not exists sponsor_status text not null default 'attiva'
  check (sponsor_status in ('lead','trattativa','attiva','pausa','scaduta'));
alter table companies add column if not exists sponsor_package text;
alter table companies add column if not exists sponsor_start date;
alter table companies add column if not exists sponsor_end date;
alter table companies add column if not exists sponsor_fee numeric(10,2);
alter table companies add column if not exists contact_name text;
alter table companies add column if not exists contact_email text;
alter table companies add column if not exists contact_phone text;
alter table companies add column if not exists next_followup date;
alter table companies add column if not exists internal_notes text;
create index if not exists idx_companies_sponsor_status on companies(sponsor_status);
