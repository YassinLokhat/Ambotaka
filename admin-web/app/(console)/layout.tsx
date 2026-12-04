'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Activity, ClipboardList, Gauge, Inbox, MapPinned, Route, Settings2, ShieldCheck, Siren, TrafficCone, LogOut } from 'lucide-react';
import { AuthContext, Me } from '@/lib/auth-context';
import { CSRF_HEADER, CSRF_VALUE } from '@/lib/backend-const';

const NAV: { href: string; label: string; perm: string; icon: typeof Activity }[] = [
  { href: '/', label: 'Tableau de bord', perm: 'admin.metrics.read', icon: Gauge },
  { href: '/incidents-techniques', label: 'Incidents techniques', perm: 'admin.tech.read', icon: Siren },
  { href: '/signalements', label: 'Incidents routiers', perm: 'admin.community.read', icon: MapPinned },
  { href: '/retours', label: 'Retours utilisateurs', perm: 'admin.feedback.read', icon: Inbox },
  { href: '/trafic', label: 'Trafic agrégé', perm: 'admin.traffic.read', icon: TrafficCone },
  { href: '/confidentialite', label: 'Suppressions', perm: 'admin.privacy.read', icon: ShieldCheck },
  { href: '/configuration', label: 'Configuration', perm: 'admin.config.read', icon: Settings2 },
  { href: '/administrateurs', label: 'Administrateurs', perm: 'admin.users.read', icon: Route },
  { href: '/audit', label: 'Journal d’audit', perm: 'admin.audit.read', icon: ClipboardList },
];

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const path = usePathname();

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/auth/me', { cache: 'no-store' }).then(async (r) => {
      if (r.status === 401) { window.location.href = '/login'; return; }
      if (!r.ok) throw new Error('Session indisponible');
      const { admin } = await r.json();
      if (!cancelled) setMe(admin as Me);
    }).catch(() => {
      if (!cancelled) setSessionError(true);
    }).finally(() => {
      if (!cancelled) setSessionLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  async function logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: { [CSRF_HEADER]: CSRF_VALUE } });
    } finally {
      window.location.href = '/login';
    }
  }
  if (!me) {
    return sessionLoading
      ? <div className="console-state" role="status" aria-live="polite"><span className="console-spinner" aria-hidden="true" />Chargement de votre session…</div>
      : <main className="console-main"><section className="console-panel max-w-xl p-6" role="alert">
          <h1 className="text-xl font-bold">{sessionError ? 'Connexion au service impossible' : 'Session indisponible'}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">La console n’a pas pu vérifier votre session. Vérifiez votre connexion puis réessayez.</p>
          <button type="button" className="mt-5 min-h-10 rounded-lg bg-signal px-4 py-2 text-sm font-bold text-black" onClick={() => window.location.reload()}>Réessayer</button>
        </section></main>;
  }
  const can = (p: string) => me.permissions.includes(p);

  return (
    <AuthContext.Provider value={{ me, can }}>
      <div className="flex min-h-screen flex-col min-[901px]:flex-row">
        <aside className="console-sidebar">
          <div className="hazard h-1.5" />
          <div className="console-brand-row">
            <Link href="/" className="console-brand" aria-label="RoadPulse, tableau de bord">
              <span className="console-brand-mark"><Activity size={21} strokeWidth={2.4} /></span>
              <span><strong>RoadPulse</strong><small>Centre de supervision</small></span>
            </Link>
          </div>
          <nav className="console-nav" aria-label="Navigation principale">
            {NAV.filter((n) => can(n.perm)).map(({ icon: Icon, ...n }) => {
              const active = n.href === '/' ? path === '/' : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href}
                  aria-current={active ? 'page' : undefined}
                  className="console-nav-link">
                  <Icon size={17} aria-hidden="true" />
                  <span>{n.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="console-account">
            <div className="console-account-copy">
              <strong>{me.username}</strong>
              <span>{me.roles.join(', ') || 'Aucun rôle'}</span>
            </div>
            <button onClick={logout} className="console-logout" aria-label="Se déconnecter" title="Se déconnecter">
              <LogOut size={17} aria-hidden="true" />
            </button>
          </div>
        </aside>
        <main className="console-main"><div className="console-main-inner">{children}</div></main>
      </div>
    </AuthContext.Provider>
  );
}
