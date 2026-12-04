'use client';
import { useState } from 'react';
import { Activity, ShieldCheck } from 'lucide-react';
import { CSRF_HEADER, CSRF_VALUE } from '@/lib/backend-const';

export default function Login() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json', [CSRF_HEADER]: CSRF_VALUE },
        body: JSON.stringify({ username: f.get('username'), password: f.get('password') }),
      });
      if (res.ok) { window.location.href = '/'; return; }
      const d = await res.json().catch(() => ({}));
      setError(d.message ?? 'Connexion impossible.');
    } catch {
      setError('Le service est momentanément inaccessible. Vérifiez votre connexion puis réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="hazard h-1.5" />
        <form onSubmit={submit} className="login-form">
          <div>
            <div className="console-brand-mark mb-5"><Activity size={21} aria-hidden="true" /></div>
            <div className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-signal">RoadPulse · Supervision</div>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight">Bienvenue</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">Connectez-vous pour accéder à la console d’administration.</p>
          </div>
          <label htmlFor="username">Identifiant
            <input id="username" name="username" autoComplete="username" required autoFocus />
          </label>
          <label htmlFor="password">Mot de passe
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <div role="alert" className="rounded-lg border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
          <button type="submit" disabled={busy} className="login-submit">
            {busy ? 'Connexion en cours…' : 'Se connecter'}
          </button>
          <p className="flex items-center justify-center gap-2 text-xs text-muted"><ShieldCheck size={14} aria-hidden="true" /> Accès réservé aux personnes autorisées</p>
        </form>
      </div>
    </main>
  );
}
