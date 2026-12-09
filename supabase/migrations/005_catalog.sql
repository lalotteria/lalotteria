-- La Lotteria — Fase 1: catalogo aziende (categorie, scheda azienda, tracciamento eventi)
-- Esegui questo file nel SQL Editor di Supabase. È idempotente: si può rilanciare senza danni.

-- 1. CATEGORIE (due livelli: parent_id null = categoria, altrimenti sottocategoria)
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references categories(id) on delete cascade,
  name text not null,
  slug text not null unique,
  icon text,                       -- nome icona (es. 'dumbbell'), mappata nel frontend
  display_order int default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);
create index if not exists categories_parent_idx on categories(parent_id);

-- 2. CAMPI AZIENDA per la scheda pubblica
alter table companies add column if not exists category_id uuid references categories(id) on delete set null;
alter table companies add column if not exists subcategory_id uuid references categories(id) on delete set null;
alter table companies add column if not exists cover_url text;
alter table companies add column if not exists city text;
alter table companies add column if not exists featured_order int;   -- ordine in vetrina (1 = prima posizione)

-- 3. TRACCIAMENTO EVENTI (visite, ricerche, schede aperte, click su Gioca, giocate)
create table if not exists events (
  id bigserial primary key,
  type text not null,
  user_id uuid references users(id) on delete set null,
  company_id uuid references companies(id) on delete set null,
  session_id text,
  meta jsonb,
  created_at timestamptz default now()
);
create index if not exists events_type_created_idx on events(type, created_at desc);
create index if not exists events_company_idx on events(company_id, type);

-- 4. CATEGORIE INIZIALI (modificabili dall'admin; non vengono duplicate se rilanci)
insert into categories (name, slug, icon, display_order) values
  ('Sport', 'sport', 'dumbbell', 1),
  ('Elettronica', 'elettronica', 'smartphone', 2),
  ('Abbigliamento', 'abbigliamento', 'shirt', 3),
  ('Beauty', 'beauty', 'sparkles', 4),
  ('Food & Beverage', 'food-beverage', 'utensils', 5),
  ('Casa', 'casa', 'home', 6),
  ('Auto & Moto', 'auto-moto', 'car', 7),
  ('Viaggi & Tempo libero', 'viaggi-tempo-libero', 'plane', 8),
  ('Servizi', 'servizi', 'briefcase', 9),
  ('Famiglia & Bambini', 'famiglia-bambini', 'baby', 10),
  ('Animali', 'animali', 'paw', 11)
on conflict (slug) do nothing;

with subs(parent_slug, name, slug, ord) as (values
  ('sport','Palestre','sport-palestre',1),('sport','Centri fitness','sport-centri-fitness',2),
  ('sport','Abbigliamento sportivo','sport-abbigliamento-sportivo',3),('sport','Negozi sportivi','sport-negozi-sportivi',4),
  ('sport','Calcio','sport-calcio',5),('sport','Tennis','sport-tennis',6),('sport','Running','sport-running',7),
  ('sport','Ciclismo','sport-ciclismo',8),('sport','Piscine','sport-piscine',9),('sport','Sport outdoor','sport-outdoor',10),
  ('elettronica','Smartphone','elettronica-smartphone',1),('elettronica','Computer','elettronica-computer',2),
  ('elettronica','TV','elettronica-tv',3),('elettronica','Audio','elettronica-audio',4),
  ('elettronica','Videogiochi','elettronica-videogiochi',5),('elettronica','Accessori','elettronica-accessori',6),
  ('elettronica','Elettrodomestici','elettronica-elettrodomestici',7),('elettronica','Informatica','elettronica-informatica',8),
  ('abbigliamento','Donna','abbigliamento-donna',1),('abbigliamento','Uomo','abbigliamento-uomo',2),
  ('abbigliamento','Bambino','abbigliamento-bambino',3),('abbigliamento','Scarpe','abbigliamento-scarpe',4),
  ('abbigliamento','Accessori','abbigliamento-accessori',5),('abbigliamento','Moda','abbigliamento-moda',6),
  ('abbigliamento','Intimo','abbigliamento-intimo',7),
  ('beauty','Profumerie','beauty-profumerie',1),('beauty','Parrucchieri','beauty-parrucchieri',2),
  ('beauty','Estetica','beauty-estetica',3),('beauty','Make-up','beauty-makeup',4),
  ('beauty','Cosmetica','beauty-cosmetica',5),('beauty','Spa','beauty-spa',6),('beauty','Wellness','beauty-wellness',7),
  ('food-beverage','Ristoranti','food-ristoranti',1),('food-beverage','Pizzerie','food-pizzerie',2),
  ('food-beverage','Bar','food-bar',3),('food-beverage','Gelaterie','food-gelaterie',4),
  ('food-beverage','Fast food','food-fast-food',5),('food-beverage','Delivery','food-delivery',6),
  ('food-beverage','Prodotti alimentari','food-prodotti-alimentari',7),
  ('casa','Arredamento','casa-arredamento',1),('casa','Complementi','casa-complementi',2),
  ('casa','Illuminazione','casa-illuminazione',3),('casa','Ferramenta','casa-ferramenta',4),
  ('casa','Giardinaggio','casa-giardinaggio',5),('casa','Casa e decorazione','casa-decorazione',6),
  ('auto-moto','Concessionarie','auto-concessionarie',1),('auto-moto','Officine','auto-officine',2),
  ('auto-moto','Gommisti','auto-gommisti',3),('auto-moto','Ricambi','auto-ricambi',4),
  ('auto-moto','Noleggio','auto-noleggio',5),('auto-moto','Autolavaggi','auto-autolavaggi',6),
  ('viaggi-tempo-libero','Hotel','viaggi-hotel',1),('viaggi-tempo-libero','Viaggi','viaggi-viaggi',2),
  ('viaggi-tempo-libero','Agenzie viaggio','viaggi-agenzie',3),('viaggi-tempo-libero','Parchi','viaggi-parchi',4),
  ('viaggi-tempo-libero','Cinema','viaggi-cinema',5),('viaggi-tempo-libero','Eventi','viaggi-eventi',6),
  ('viaggi-tempo-libero','Intrattenimento','viaggi-intrattenimento',7),
  ('servizi','Assicurazioni','servizi-assicurazioni',1),('servizi','Banche','servizi-banche',2),
  ('servizi','Professionisti','servizi-professionisti',3),('servizi','Agenzie immobiliari','servizi-immobiliari',4),
  ('servizi','Servizi alle imprese','servizi-imprese',5),('servizi','Formazione','servizi-formazione',6),
  ('servizi','Consulenza','servizi-consulenza',7),
  ('famiglia-bambini','Giochi','famiglia-giochi',1),('famiglia-bambini','Abbigliamento bambini','famiglia-abbigliamento',2),
  ('famiglia-bambini','Asili','famiglia-asili',3),('famiglia-bambini','Attività','famiglia-attivita',4),
  ('famiglia-bambini','Prodotti per bambini','famiglia-prodotti',5),
  ('animali','Pet shop','animali-pet-shop',1),('animali','Veterinari','animali-veterinari',2),
  ('animali','Toelettatura','animali-toelettatura',3),('animali','Servizi animali','animali-servizi',4)
)
insert into categories (parent_id, name, slug, display_order)
select p.id, s.name, s.slug, s.ord
from subs s join categories p on p.slug = s.parent_slug and p.parent_id is null
on conflict (slug) do nothing;
