-- La Lotteria — Admin & Partner Management System
-- Adds discount codes, partner requests, role-based access, and partner portal

-- 1. Extend companies table with partner-specific fields
alter table companies add column if not exists is_partner boolean default false;
alter table companies add column if not exists partner_story text;
alter table companies add column if not exists partner_tagline text;
alter table companies add column if not exists contact_email text;
alter table companies add column if not exists contact_name text;

-- 2. Update users table with role-based access
alter table users add column if not exists role text default 'user' check (role in ('user', 'admin', 'partner'));
alter table users add column if not exists company_id uuid references companies(id) on delete set null;
alter table users add column if not exists is_active boolean default true;

-- 3. Discount codes table
create table if not exists discount_codes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  code text not null unique,
  validation_method text not null check (validation_method in ('automatic', 'manual', 'qr_code')),
  api_endpoint text,
  api_key_encrypted text,
  max_uses int not null default 1,
  used_count int not null default 0,
  is_active boolean default true,
  discount_type text not null check (discount_type in ('percentage', 'fixed_amount', 'bogo')),
  discount_value numeric not null,
  valid_from timestamptz default now(),
  valid_until timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. Partner signup requests
create table if not exists partner_requests (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_email text not null,
  contact_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 5. Track redeemed codes for audit trail
create table if not exists redeemed_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  code_id uuid not null references discount_codes(id) on delete cascade,
  prize_id uuid references prizes(id) on delete set null,
  redemption_method text not null check (redemption_method in ('online', 'physical', 'qr_scan')),
  redemption_date timestamptz default now(),
  validation_status text default 'pending' check (validation_status in ('pending', 'validated', 'rejected')),
  notes text
);

-- 6. Create indexes for performance
create index if not exists idx_companies_is_partner on companies(is_partner);
create index if not exists idx_discount_codes_company on discount_codes(company_id);
create index if not exists idx_discount_codes_code on discount_codes(code);
create index if not exists idx_discount_codes_active on discount_codes(is_active, valid_from, valid_until);
create index if not exists idx_partner_requests_status on partner_requests(status);
create index if not exists idx_partner_requests_email on partner_requests(contact_email);
create index if not exists idx_redeemed_codes_user on redeemed_codes(user_id);
create index if not exists idx_redeemed_codes_code on redeemed_codes(code_id);
create index if not exists idx_users_company on users(company_id);
create index if not exists idx_users_role on users(role);

-- 7. Row Level Security Policies
-- Enable RLS on all new tables
alter table discount_codes enable row level security;
alter table partner_requests enable row level security;
alter table redeemed_codes enable row level security;

-- Allow admins to see all discount codes
create policy "Admin see all discount codes" on discount_codes
  for select using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- Allow partners to see their own discount codes
create policy "Partner see own discount codes" on discount_codes
  for select using (
    exists (
      select 1 from users 
      where users.id = auth.uid() 
      and users.role = 'partner' 
      and users.company_id = discount_codes.company_id
    )
  );

-- Allow admins to manage all discount codes
create policy "Admin manage discount codes" on discount_codes
  for all using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- Allow partners to manage their own discount codes
create policy "Partner manage own discount codes" on discount_codes
  for all using (
    exists (
      select 1 from users 
      where users.id = auth.uid() 
      and users.role = 'partner' 
      and users.company_id = discount_codes.company_id
    )
  );

-- Anyone can see partner requests (for signup flow)
create policy "Public see partner requests" on partner_requests
  for select using (true);

-- Admins can manage partner requests
create policy "Admin manage partner requests" on partner_requests
  for all using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- Users can see their own redemptions
create policy "User see own redemptions" on redeemed_codes
  for select using (user_id = auth.uid());

-- Admins can see all redemptions
create policy "Admin see all redemptions" on redeemed_codes
  for select using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- Admins can manage all redemptions
create policy "Admin manage redemptions" on redeemed_codes
  for all using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- 8. Update user_premi RLS to restrict access
alter table user_premi enable row level security;

create policy "User see own prizes" on user_premi
  for select using (user_id = auth.uid());

create policy "Admin see all prizes" on user_premi
  for select using (
    exists (select 1 from users where users.id = auth.uid() and users.role = 'admin')
  );

-- 9. Update companies RLS for public access
alter table companies enable row level security;

create policy "Public see companies" on companies
  for select using (true);

create policy "Admin and partner update own company" on companies
  for update using (
    exists (
      select 1 from users 
      where users.id = auth.uid() 
      and (
        users.role = 'admin' 
        or (users.role = 'partner' and users.company_id = companies.id)
      )
    )
  );

