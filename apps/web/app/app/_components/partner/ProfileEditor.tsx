'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, ImagePlus, Loader2, Check } from 'lucide-react';
import { api } from '../../../../lib/api';
import Modal from '../Modal';

export type PartnerCompany = {
  id: string;
  name: string;
  legal_name?: string | null; vat_number?: string | null;
  description?: string | null; partner_tagline?: string | null; partner_story?: string | null;
  address?: string | null; postal_code?: string | null; city?: string | null; province?: string | null;
  phone?: string | null; whatsapp?: string | null; public_email?: string | null; opening_hours?: string | null;
  contact_name?: string | null; contact_email?: string | null; contact_phone?: string | null;
  website?: string | null; instagram?: string | null; facebook?: string | null; tiktok?: string | null;
  logo_url?: string | null; cover_url?: string | null; color?: string | null;
};

export const mediaSrc = (url?: string | null) => (!url ? '' : url.startsWith('/') ? url : url);

const input = 'w-full px-4 py-2.5 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition text-sm';
const label = 'block text-xs font-semibold text-muted mb-1.5';

function Field({ name, title, form, set, placeholder, type = 'text', area = false, hint }: { name: keyof PartnerCompany; title: string; form: Record<string, string>; set: (k: string, v: string) => void; placeholder?: string; type?: string; area?: boolean; hint?: string }) {
  return (
    <div>
      <label className={label} htmlFor={`pf-${name}`}>{title}</label>
      {area ? (
        <textarea id={`pf-${name}`} rows={4} value={form[name] ?? ''} onChange={(e) => set(name, e.target.value)} placeholder={placeholder} className={`${input} resize-y`} />
      ) : (
        <input id={`pf-${name}`} type={type} value={form[name] ?? ''} onChange={(e) => set(name, e.target.value)} placeholder={placeholder} className={input} />
      )}
      {hint && <p className="text-[11px] text-muted mt-1">{hint}</p>}
    </div>
  );
}

// Ridimensiona nel browser prima dell'invio: logo max 600 px (PNG, mantiene la trasparenza), copertina max 1800 px (JPG)
async function prepareImage(file: File, kind: 'logo' | 'cover'): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = kind === 'logo' ? 600 : 1800;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  if (kind === 'cover') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(kind === 'logo' ? 'image/png' : 'image/jpeg', 0.88);
}

export default function ProfileEditor({ open, onClose, company, onSaved }: { open: boolean; onClose: () => void; company: PartnerCompany; onSaved: (c: PartnerCompany) => void }) {
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(company).map(([k, v]) => [k, v == null ? '' : String(v)])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null);
  // fotografia dei dati salvati: serve a capire se ci sono modifiche non salvate
  const [base, setBase] = useState(() => JSON.stringify(form));
  const [confirmClose, setConfirmClose] = useState(false);
  const dirty = JSON.stringify(form) !== base;
  const requestClose = () => { if (dirty && !saving) setConfirmClose(true); else onClose(); };
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => { setSaved(false); setConfirmClose(false); setForm((f) => ({ ...f, [k]: v })); };

  const upload = async (kind: 'logo' | 'cover', file?: File) => {
    if (!file) return;
    setError(null);
    setUploading(kind);
    try {
      const data = await prepareImage(file, kind);
      const r = await api<{ url: string }>('/partner/upload', { method: 'POST', body: JSON.stringify({ kind, data }) });
      // l'immagine è già salvata dal server: si aggiorna solo quella, le altre modifiche restano in bozza
      const key = kind === 'logo' ? 'logo_url' : 'cover_url';
      setForm((f) => ({ ...f, [key]: r.url }));
      setBase((b) => JSON.stringify({ ...JSON.parse(b), [key]: r.url }));
      onSaved({ ...company, [key]: r.url } as PartnerCompany);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Caricamento non riuscito');
    } finally { setUploading(null); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(null);
    try {
      const body: Record<string, string> = {};
      for (const [k, v] of Object.entries(form)) if (k !== 'id') body[k] = v;
      const r = await api<{ company: PartnerCompany; skipped?: string[] }>('/partner/me', { method: 'PATCH', body: JSON.stringify(body) });
      onSaved(r.company);
      setBase(JSON.stringify(form));
      setConfirmClose(false);
      setSaved(true);
      if (r.skipped?.length) setError('Alcuni campi non sono ancora attivi sul database (migrazione 013).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salvataggio non riuscito');
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open}
      onClose={requestClose}
      label="Profilo azienda"
      className="max-w-3xl"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {error && <p role="alert" className="mr-auto text-sm text-orange">{error}</p>}
          {saved && !dirty && <span className="inline-flex items-center gap-1.5 text-sm text-green-400"><Check size={16} /> Salvato</span>}
          {confirmClose && (
            <span className="mr-auto inline-flex flex-wrap items-center gap-3 text-sm text-gold" role="alert">
              Hai modifiche non salvate.
              <button type="button" onClick={() => setConfirmClose(false)} className="font-bold underline">Continua a modificare</button>
              <button type="button" onClick={onClose} className="font-bold underline text-orange">Chiudi senza salvare</button>
            </span>
          )}
          <button type="button" onClick={requestClose} className="rounded-full px-5 py-2.5 text-sm font-semibold text-muted hover:text-white transition">Chiudi</button>
          <button type="submit" form="profile-form" disabled={saving} className="rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-7 py-2.5 btn-glow transition disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 size={16} className="animate-spin" />} Salva modifiche
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={save} className="space-y-8">
        <div className="flex items-start justify-between gap-4 pr-12">
          <div>
            <h2 className="font-baloo font-bold text-2xl">Profilo dell&apos;azienda</h2>
            <p className="text-sm text-muted mt-1">Quello che scrivi qui è ciò che gli utenti vedono nella tua scheda sul sito.</p>
          </div>
          <Link href={`/azienda/${company.id}`} target="_blank" className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-gold hover:underline">Vedi la scheda <ExternalLink size={14} aria-hidden /></Link>
        </div>

        <section className="space-y-4">
          <h3 className="font-baloo font-bold text-lg">Immagini</h3>
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <div className="relative h-36 md:h-44 bg-navy-dark/60 group" style={form.cover_url ? { background: `center / cover no-repeat url(${mediaSrc(form.cover_url)})` } : undefined}>
              <button type="button" onClick={() => coverRef.current?.click()} className="absolute right-3 top-3 inline-flex items-center gap-2 rounded-full bg-navy-dark/80 border border-white/20 px-4 py-2 text-xs font-bold hover:border-gold transition">
                {uploading === 'cover' ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} {form.cover_url ? 'Cambia copertina' : 'Carica copertina'}
              </button>
              <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { upload('cover', e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <div className="flex items-center gap-4 p-4">
              <div className="w-20 h-20 rounded-2xl bg-white overflow-hidden flex items-center justify-center shrink-0">
                {form.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaSrc(form.logo_url)} alt="Logo" className="w-full h-full object-contain" /> : <span className="text-navy-dark font-bold text-2xl">{(form.name || '?').charAt(0)}</span>}
              </div>
              <div>
                <button type="button" onClick={() => logoRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-bold hover:border-gold transition">
                  {uploading === 'logo' ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} {form.logo_url ? 'Cambia logo' : 'Carica logo'}
                </button>
                <p className="text-[11px] text-muted mt-2">Logo quadrato o rotondo, PNG o JPG. Copertina consigliata: 1600×520.</p>
                <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { upload('logo', e.target.files?.[0]); e.target.value = ''; }} />
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-baloo font-bold text-lg">L&apos;azienda</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field name="name" title="Nome dell'azienda" form={form} set={set} />
            <Field name="legal_name" title="Ragione sociale" form={form} set={set} hint="Non è visibile al pubblico." />
            <Field name="vat_number" title="Partita IVA" form={form} set={set} hint="Non è visibile al pubblico." />
            <Field name="partner_tagline" title="Frase di presentazione" form={form} set={set} placeholder="Una riga che ti descrive" />
          </div>
          <Field name="description" title="Descrizione breve" form={form} set={set} area />
          <Field name="partner_story" title="La tua storia" form={form} set={set} area hint="Facoltativo: appare nella tua scheda." />
        </section>

        <section className="space-y-4">
          <h3 className="font-baloo font-bold text-lg">Sede e contatti</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><Field name="address" title="Indirizzo" form={form} set={set} placeholder="Via, numero civico" /></div>
            <Field name="postal_code" title="CAP" form={form} set={set} />
            <Field name="city" title="Città" form={form} set={set} />
            <Field name="province" title="Provincia" form={form} set={set} placeholder="es. LO" />
            <Field name="phone" title="Telefono" type="tel" form={form} set={set} />
            <Field name="whatsapp" title="WhatsApp" type="tel" form={form} set={set} />
            <Field name="public_email" title="Email pubblica" type="email" form={form} set={set} />
          </div>
          <Field name="opening_hours" title="Orari di apertura" form={form} set={set} area placeholder={'Lun–Sab 9:00–13:00 / 15:30–19:30\nDomenica chiuso'} />
        </section>

        <section className="space-y-4">
          <h3 className="font-baloo font-bold text-lg">Sito e social</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field name="website" title="Sito web" form={form} set={set} placeholder="www.tuosito.it" />
            <Field name="instagram" title="Instagram" form={form} set={set} placeholder="@tuonegozio" />
            <Field name="facebook" title="Facebook" form={form} set={set} placeholder="link alla pagina" />
            <Field name="tiktok" title="TikTok" form={form} set={set} placeholder="@tuonegozio" />
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-baloo font-bold text-lg">Referente interno</h3>
          <p className="text-xs text-muted -mt-2">Chi gestisce La Lotteria per conto dell&apos;azienda. Lo vede solo il nostro team.</p>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field name="contact_name" title="Nome e cognome" form={form} set={set} />
            <Field name="contact_email" title="Email" type="email" form={form} set={set} />
            <Field name="contact_phone" title="Telefono" type="tel" form={form} set={set} />
          </div>
        </section>
      </form>
    </Modal>
  );
}

