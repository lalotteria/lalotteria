-- Aggiunge l'ordine visivo dei premi, separato dal "peso" (probabilità di vincita)
alter table prizes add column if not exists display_order integer;

-- Inizializza l'ordine attuale in base alla data di creazione, cosi i premi esistenti
-- mantengono l'ordine in cui li hai aggiunti finora
with ordered as (
  select id, row_number() over (partition by company_id order by created_at) as rn
  from prizes
)
update prizes p
set display_order = ordered.rn
from ordered
where p.id = ordered.id
and p.display_order is null;
