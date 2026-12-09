// ========== ADMIN ENDPOINTS ==========
// These endpoints should be added to /apps/api/src/index.js before app.listen()
// Middleware for role-based access control included

// ========== ROLE-BASED MIDDLEWARE ==========
const requireAdmin = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Non autenticato' });
  // Note: In production, fetch user role from DB or JWT
  // For now, checking if email is in admin list or has admin role from token
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accesso ristretto ai soli amministratori' });
  }
  next();
};

const requirePartner = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Non autenticato' });
  if (req.user.role !== 'partner') {
    return res.status(403).json({ error: 'Accesso ristretto ai soli partner' });
  }
  next();
};

// ========== COMPANIES MANAGEMENT (ADMIN) ==========
// GET /admin/companies — List all companies
app.get('/admin/companies', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .order('name');
    if (error) throw error;
    res.json({ companies: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/companies — Create new company
app.post('/admin/companies', requireAdmin, async (req, res) => {
  try {
    const { name, description, website, instagram, logo_url, color, is_partner, partner_story, partner_tagline, contact_email, contact_name } = req.body;
    
    if (!name) return res.status(400).json({ error: 'Nome azienda obbligatorio' });
    
    const { data, error } = await supabase
      .from('companies')
      .insert([{
        name,
        description,
        website,
        instagram,
        logo_url,
        color,
        is_partner: is_partner || false,
        partner_story,
        partner_tagline,
        contact_email,
        contact_name,
      }])
      .select();
    
    if (error) throw error;
    res.status(201).json({ company: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/companies/:id — Update company
app.patch('/admin/companies/:id', requireAdmin, async (req, res) => {
  try {
    const { name, description, website, instagram, logo_url, color, is_partner, partner_story, partner_tagline, contact_email, contact_name } = req.body;
    
    const { data, error } = await supabase
      .from('companies')
      .update({
        name,
        description,
        website,
        instagram,
        logo_url,
        color,
        is_partner,
        partner_story,
        partner_tagline,
        contact_email,
        contact_name,
      })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ company: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /admin/companies/:id — Delete company (soft delete with is_active or hard delete)
app.delete('/admin/companies/:id', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .delete()
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ success: true, message: 'Azienda eliminata' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PRIZES MANAGEMENT (ADMIN) ==========
// GET /admin/prizes — List all prizes with company info
app.get('/admin/prizes', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('prizes')
      .select('*, companies(id, name)')
      .order('name');
    if (error) throw error;
    res.json({ prizes: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/prizes — Create new prize
app.post('/admin/prizes', requireAdmin, async (req, res) => {
  try {
    const { company_id, name, description, image_url, weight, is_active, expires_at } = req.body;
    
    if (!company_id || !name) return res.status(400).json({ error: 'ID azienda e nome premio obbligatori' });
    
    const { data, error } = await supabase
      .from('prizes')
      .insert([{
        company_id,
        name,
        description,
        image_url,
        weight: weight || 1,
        is_active: is_active !== false,
        expires_at,
      }])
      .select();
    
    if (error) throw error;
    res.status(201).json({ prize: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/prizes/:id — Update prize
app.patch('/admin/prizes/:id', requireAdmin, async (req, res) => {
  try {
    const { name, description, image_url, weight, is_active, expires_at } = req.body;
    
    const { data, error } = await supabase
      .from('prizes')
      .update({ name, description, image_url, weight, is_active, expires_at })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Premio non trovato' });
    res.json({ prize: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /admin/prizes/:id
app.delete('/admin/prizes/:id', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('prizes')
      .delete()
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Premio non trovato' });
    res.json({ success: true, message: 'Premio eliminato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== DISCOUNT CODES MANAGEMENT (ADMIN) ==========
// GET /admin/discount-codes — List all discount codes
app.get('/admin/discount-codes', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*, companies(id, name)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ codes: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/discount-codes — Generate new discount code (auto-generates format)
app.post('/admin/discount-codes', requireAdmin, async (req, res) => {
  try {
    const { company_id, max_uses, discount_type, discount_value, valid_from, valid_until, validation_method, api_endpoint, api_key_encrypted } = req.body;
    
    if (!company_id || !discount_type || discount_value === undefined) {
      return res.status(400).json({ error: 'ID azienda, tipo sconto e valore obbligatori' });
    }
    
    // Auto-generate code in format LOTTERIA-XXXXXX
    const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const randomCode = Array.from({ length: 8 }, () => 
      codeAlphabet[Math.floor(Math.random() * codeAlphabet.length)]
    ).join('');
    const code = `LOTTERIA-${randomCode}`;
    
    const { data, error } = await supabase
      .from('discount_codes')
      .insert([{
        company_id,
        code,
        max_uses: max_uses || 1,
        discount_type,
        discount_value,
        valid_from: valid_from || new Date().toISOString(),
        valid_until,
        validation_method: validation_method || 'manual',
        api_endpoint,
        api_key_encrypted,
        is_active: true,
      }])
      .select();
    
    if (error) throw error;
    res.status(201).json({ code: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/discount-codes/:id — Update discount code
app.patch('/admin/discount-codes/:id', requireAdmin, async (req, res) => {
  try {
    const { max_uses, is_active, valid_until, discount_value } = req.body;
    
    const { data, error } = await supabase
      .from('discount_codes')
      .update({
        max_uses,
        is_active,
        valid_until,
        discount_value,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Codice sconto non trovato' });
    res.json({ code: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PARTNER REQUESTS MANAGEMENT (ADMIN) ==========
// GET /admin/partner-requests — List all pending partner signup requests
app.get('/admin/partner-requests', requireAdmin, async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    const query = supabase
      .from('partner_requests')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (status !== 'all') {
      query.eq('status', status);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    res.json({ requests: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/partner-requests/:id/approve — Approve request and create partner account
app.post('/admin/partner-requests/:id/approve', requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password || password.length < 12) {
      return res.status(400).json({ error: 'Password deve essere almeno 12 caratteri' });
    }
    
    // Get the partner request
    const { data: requestData, error: fetchErr } = await supabase
      .from('partner_requests')
      .select('*')
      .eq('id', req.params.id)
      .single();
    
    if (fetchErr || !requestData) return res.status(404).json({ error: 'Richiesta non trovata' });
    
    // Create company
    const { data: companyData, error: companyErr } = await supabase
      .from('companies')
      .insert([{
        name: requestData.company_name,
        contact_email: requestData.contact_email,
        contact_name: requestData.contact_name,
        is_partner: true,
      }])
      .select();
    
    if (companyErr) throw companyErr;
    
    const companyId = companyData[0].id;
    
    // Hash password
    const hashedPassword = await bcryptjs.hash(password, 10);
    
    // Create user account
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .insert([{
        email: requestData.contact_email,
        password_hash: hashedPassword,
        nome: requestData.contact_name,
        role: 'partner',
        company_id: companyId,
        is_active: true,
      }])
      .select();
    
    if (userErr) throw userErr;
    
    // Update request status
    const { error: updateErr } = await supabase
      .from('partner_requests')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', req.params.id);
    
    if (updateErr) throw updateErr;
    
    res.json({ 
      success: true, 
      message: 'Partner account creato con successo',
      company: companyData[0],
      user: { email: userData[0].email, nome: userData[0].nome },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/partner-requests/:id/reject — Reject request
app.post('/admin/partner-requests/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { notes } = req.body;
    
    const { data, error } = await supabase
      .from('partner_requests')
      .update({ 
        status: 'rejected', 
        notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Richiesta non trovata' });
    res.json({ success: true, message: 'Richiesta rifiutata' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PARTNER SELF-SERVICE ENDPOINTS ==========
// GET /partner/me — Get partner's own company info
app.get('/partner/me', requirePartner, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('company_id, nome, email')
      .eq('id', req.user.id)
      .single();
    
    if (error) throw error;
    
    // Get company details
    const { data: company, error: companyErr } = await supabase
      .from('companies')
      .select('*')
      .eq('id', data.company_id)
      .single();
    
    if (companyErr) throw companyErr;
    
    res.json({ company, user: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /partner/me — Update partner's own company info (website, instagram, logo, story)
app.patch('/partner/me', requirePartner, async (req, res) => {
  try {
    const { website, instagram, logo_url, partner_tagline, partner_story } = req.body;
    
    // Get partner's company_id from users table
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .select('company_id')
      .eq('id', req.user.id)
      .single();
    
    if (userErr) throw userErr;
    
    const { data, error } = await supabase
      .from('companies')
      .update({
        website,
        instagram,
        logo_url,
        partner_tagline,
        partner_story,
      })
      .eq('id', userData.company_id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ company: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /partner/codes — Get partner's discount codes with usage stats
app.get('/partner/codes', requirePartner, async (req, res) => {
  try {
    // Get partner's company_id
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .select('company_id')
      .eq('id', req.user.id)
      .single();
    
    if (userErr) throw userErr;
    
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*, redeemed_codes(count)')
      .eq('company_id', userData.company_id)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    const codes = data.map(code => ({
      ...code,
      redemption_count: code.redeemed_codes?.length || 0,
      usage_percentage: (code.used_count / code.max_uses * 100).toFixed(1),
    }));
    
    res.json({ codes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /partner/analytics — Get partner analytics (prizes won, codes redeemed)
app.get('/partner/analytics', requirePartner, async (req, res) => {
  try {
    // Get partner's company_id
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .select('company_id')
      .eq('id', req.user.id)
      .single();
    
    if (userErr) throw userErr;
    
    // Get prizes won from this company
    const { data: prizes, error: prizesErr } = await supabase
      .from('user_premi')
      .select('id, won_at, used')
      .eq('company_id', userData.company_id);
    
    if (prizesErr) throw prizesErr;
    
    // Get codes redeemed
    const { data: redeemed, error: redeemedErr } = await supabase
      .from('redeemed_codes')
      .select('*, discount_codes(code, discount_value)')
      .eq('discount_codes.company_id', userData.company_id);
    
    if (redeemedErr) throw redeemedErr;
    
    res.json({
      analytics: {
        total_prizes_won: prizes?.length || 0,
        prizes_redeemed: prizes?.filter(p => p.used)?.length || 0,
        total_codes_redeemed: redeemed?.length || 0,
        last_30_days: {
          prizes_won: prizes?.filter(p => new Date(p.won_at) > new Date(Date.now() - 30*86400000))?.length || 0,
          codes_redeemed: redeemed?.filter(r => new Date(r.redemption_date) > new Date(Date.now() - 30*86400000))?.length || 0,
        }
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== DISCOUNT CODE VALIDATION (PUBLIC/ECOMMERCE) ==========
// POST /validate-discount — Validate discount code for ecommerce integration
app.post('/validate-discount', async (req, res) => {
  try {
    const { code, user_id } = req.body;
    
    if (!code) return res.status(400).json({ error: 'Codice sconto obbligatorio' });
    
    const { data: codeData, error: codeErr } = await supabase
      .from('discount_codes')
      .select('*, companies(id, name)')
      .eq('code', code)
      .single();
    
    if (codeErr || !codeData) return res.status(404).json({ error: 'Codice non valido' });
    
    // Check if code is active and within validity period
    const now = new Date().toISOString();
    if (!codeData.is_active || 
        new Date(codeData.valid_from) > new Date(now) ||
        (codeData.valid_until && new Date(codeData.valid_until) < new Date(now))) {
      return res.status(400).json({ error: 'Codice scaduto o non valido' });
    }
    
    // Check usage limit
    if (codeData.used_count >= codeData.max_uses) {
      return res.status(400).json({ error: 'Codice esaurito' });
    }
    
    res.json({
      valid: true,
      code: codeData.code,
      company: codeData.companies,
      discount_type: codeData.discount_type,
      discount_value: codeData.discount_value,
      remaining_uses: codeData.max_uses - codeData.used_count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /redeem-discount — Mark code as used and record redemption
app.post('/redeem-discount', async (req, res) => {
  try {
    const { code, user_id, prize_id, redemption_method } = req.body;
    
    if (!code || !user_id) return res.status(400).json({ error: 'Codice e utente obbligatori' });
    
    // Get code info
    const { data: codeData, error: codeErr } = await supabase
      .from('discount_codes')
      .select('id, used_count, max_uses')
      .eq('code', code)
      .single();
    
    if (codeErr || !codeData) return res.status(404).json({ error: 'Codice non trovato' });
    
    // Check if we can use it
    if (codeData.used_count >= codeData.max_uses) {
      return res.status(400).json({ error: 'Codice esaurito' });
    }
    
    // Increment used_count
    const { error: updateErr } = await supabase
      .from('discount_codes')
      .update({ used_count: codeData.used_count + 1 })
      .eq('id', codeData.id);
    
    if (updateErr) throw updateErr;
    
    // Record redemption
    const { data: redemption, error: redemptionErr } = await supabase
      .from('redeemed_codes')
      .insert([{
        user_id,
        code_id: codeData.id,
        prize_id,
        redemption_method: redemption_method || 'online',
        validation_status: 'validated',
      }])
      .select();
    
    if (redemptionErr) throw redemptionErr;
    
    res.json({ 
      success: true, 
      message: 'Codice riscattato con successo',
      redemption: redemption[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PUBLIC ENDPOINTS ==========
// POST /partner-request — Public endpoint for companies to request partner status
app.post('/partner-request', async (req, res) => {
  try {
    const { company_name, contact_email, contact_name } = req.body;
    
    if (!company_name || !contact_email || !contact_name) {
      return res.status(400).json({ error: 'Nome azienda, email e nome contatto obbligatori' });
    }
    
    const { data, error } = await supabase
      .from('partner_requests')
      .insert([{
        company_name,
        contact_email,
        contact_name,
        status: 'pending',
      }])
      .select();
    
    if (error) throw error;
    res.status(201).json({ 
      success: true, 
      message: 'Richiesta inviata con successo. Ti contatteremo presto!',
      request: data[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

