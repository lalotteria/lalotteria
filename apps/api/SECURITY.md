# 🔒 Security Configuration

## Environment Variables Setup

### Development (`.env.local`)
Used locally for testing. **Never commit this file.**

```bash
cp .env.local ~/.env.lotteria.local  # Backup locale
```

Key variables:
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_KEY` - Service role key (admin access, bypasses RLS)
- `JWT_SECRET` - Token signing secret
- `FRONTEND_URL` - CORS origin (localhost:3000 in dev)

### Production (`.env.production`)
Never hardcode real values. Use your deployment platform's secrets manager.

**Supported platforms:**
- **Vercel** → Settings → Environment Variables
- **Railway** → Project Settings → Variables
- **Heroku** → Config Vars
- **Docker** → Build args or secrets
- **Traditional VPS** → Systemd service or PM2 file

### Setting up Production Secrets

```bash
# 1. Generate a secure JWT_SECRET
openssl rand -base64 32

# 2. Get SUPABASE_SERVICE_KEY from Supabase dashboard
# Project Settings → API → Service Role Key

# 3. Set in your platform:
# SUPABASE_URL=https://your-project.supabase.co
# SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
# JWT_SECRET=<generated-secret>
# FRONTEND_URL=https://lalotteria.com
```

## Security Layers

### 1. Rate Limiting ✅
- Global: 100 req/15 min per IP
- Auth: 5 attempts/15 min per IP
- Spin: 2 spins/min per user
- **Defense**: Brute force, DDoS, spam

### 2. Input Validation ✅
- Email: Valid format, max 255 chars
- Password: 12+ chars, mixed case, numbers, symbols
- Nome: Only letters/spaces/apostrophes (XSS prevention)
- **Defense**: Injection attacks, malformed data

### 3. Row Level Security (RLS) ✅
- Users see only their own data
- Even with leaked SERVICE_KEY, users isolated
- Database enforces per-user access
- **Defense**: Data breach isolation

### 4. JWT Authentication ✅
- Bearer token required for protected endpoints
- 7-day expiration
- HS256 signature verification
- **Defense**: Unauthorized access

### 5. Password Hashing ✅
- bcryptjs with 10 rounds (production: 12)
- Salted hashes stored in DB
- **Defense**: Rainbow table attacks

### 6. CORS ✅
- Restricted to frontend origin
- Credentials: true for auth
- **Defense**: Cross-origin attacks

## AI/Bot Attack Defense

La Lotteria is protected against automated agent attacks:

| Attack Type | Layer | Defense |
|-------------|-------|---------|
| Credential brute force | Rate limiting + Auth limiter | ✅ 5 attempts/15min |
| API spam | Global rate limiter | ✅ 100 req/15min |
| Data injection | Input validation + Zod | ✅ Type-safe schemas |
| XSS via nome | Regex validation | ✅ Blocks `< > { } /` |
| Data access | RLS policies | ✅ Per-user isolation |
| Token forgery | JWT signature | ✅ HS256 verification |

## Monitoring & Alerts

**Recommended setup:**
- Monitor rate limit hits (429 responses)
- Alert on multiple failed logins from same IP
- Log all PATCH requests to `/user/premi`
- Track unusual spin patterns

## Incident Response

If you suspect a breach:

1. **Revoke compromised tokens**
   ```sql
   -- Supabase: No built-in revocation, use expiration
   -- Change JWT_SECRET immediately (invalidates all tokens)
   ```

2. **Rotate SUPABASE_SERVICE_KEY**
   - Supabase → Project Settings → API
   - Generate new key, update deployment

3. **Review logs**
   - Check for unusual API access patterns
   - Audit all `user_premi` modifications

4. **Reset user passwords** (optional, only if compromised)

## Deployment Checklist

- [ ] `.gitignore` excludes `.env*` files
- [ ] Production secrets set in deployment platform
- [ ] `NODE_ENV=production` in production
- [ ] `BCRYPT_ROUNDS=12` in production
- [ ] HTTPS/TLS enabled (not HTTP)
- [ ] Rate limiting verified
- [ ] RLS policies enabled in Supabase
- [ ] CORS origin set to production domain
- [ ] Helmet security headers active
- [ ] Monitoring/alerting configured

## Reference

- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [Supabase RLS Guide](https://supabase.com/docs/guides/auth/row-level-security)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8949)
