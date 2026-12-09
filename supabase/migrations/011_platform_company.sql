-- 011: azienda "di piattaforma" (La Lotteria) per i premi-biglietto: non compare nel catalogo
alter table companies add column if not exists is_platform boolean not null default false;
