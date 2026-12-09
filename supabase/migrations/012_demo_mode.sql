-- 012: ruolo Commerciale + modalità demo
-- Esegui nel SQL Editor di Supabase DOPO 011. Idempotente.

-- 1. Il ruolo 'commerciale' è ammesso (stesso vincolo di prima + commerciale)
do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    where rel.relname = 'users' and con.contype = 'c' and pg_get_constraintdef(con.oid) ilike '%role%'
  loop
    execute format('alter table users drop constraint %I', c);
  end loop;
  alter table users add constraint users_role_check check (role in ('user', 'admin', 'partner', 'commerciale'));
end $$;

-- 2. Marcatura dei dati demo: servono solo per poterli azzerare senza toccare i dati veri
alter table users            add column if not exists is_demo boolean not null default false;
alter table companies        add column if not exists is_demo boolean not null default false;
alter table categories       add column if not exists is_demo boolean not null default false;
alter table draws            add column if not exists is_demo boolean not null default false;
alter table partner_requests add column if not exists is_demo boolean not null default false;

create index if not exists users_is_demo_idx on users(is_demo) where is_demo;
create index if not exists companies_is_demo_idx on companies(is_demo) where is_demo;
