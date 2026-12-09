-- La Lotteria — RPC Functions per daily spin management

-- Funzione per controllare e registrare un giro giornaliero
-- Ritorna true se il giro è stato concesso, false se già girato oggi
CREATE OR REPLACE FUNCTION public.claim_daily_spin(p_user uuid)
RETURNS boolean AS $$
DECLARE
  v_today date;
  v_count int;
  v_row_id uuid;
BEGIN
  v_today := CURRENT_DATE AT TIME ZONE 'UTC';

  -- Prova a trovare il record di oggi
  SELECT id, spin_count INTO v_row_id, v_count
  FROM user_daily_spins
  WHERE user_id = p_user AND spin_date = v_today
  FOR UPDATE;

  IF v_row_id IS NULL THEN
    -- Primo giro di oggi: crea il record
    INSERT INTO user_daily_spins (user_id, spin_date, spin_count, last_spin_at)
    VALUES (p_user, v_today, 1, now());
    RETURN true;
  ELSIF v_count >= 1 THEN
    -- Già girato oggi
    RETURN false;
  ELSE
    -- spin_count è 0, incrementa e consenti il giro
    UPDATE user_daily_spins
    SET spin_count = 1, last_spin_at = now()
    WHERE id = v_row_id;
    RETURN true;
  END IF;
EXCEPTION WHEN unique_violation THEN
  -- Race condition: un altro processo ha già creato il record
  -- Riprova a leggere
  SELECT spin_count INTO v_count
  FROM user_daily_spins
  WHERE user_id = p_user AND spin_date = v_today;
  RETURN v_count < 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Funzione per rilasciare un giro (in caso di errore durante lo spin)
-- Decrementa lo spin_count per permettere un nuovo tentativo
CREATE OR REPLACE FUNCTION public.release_daily_spin(p_user uuid)
RETURNS void AS $$
DECLARE
  v_today date;
BEGIN
  v_today := CURRENT_DATE AT TIME ZONE 'UTC';

  UPDATE user_daily_spins
  SET spin_count = 0
  WHERE user_id = p_user AND spin_date = v_today;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
