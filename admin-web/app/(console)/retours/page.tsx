'use client';
import { useState } from 'react';
import { Badge, Button, fmt, Notice, PageHeader, Panel, Stat, State, Table, Td } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError, useApi } from '@/lib/client';

type Category = 'GPS_IMPRECIS' | 'ITINERAIRE_INCORRECT' | 'NAVIGATION' | 'AUTRE';
type Status = 'NOUVEAU' | 'EN_COURS' | 'RESOLU' | 'REJETE';
interface Feedback {
  id: string; category: Category; description: string; status: Status;
  createdAt: string; updatedAt: string; statusUpdatedAt: string | null; statusUpdatedBy: string | null;
}
interface FeedbackResponse { feedback: Feedback[]; counts: Record<string, number> }

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'GPS_IMPRECIS', label: 'GPS imprécis' },
  { value: 'ITINERAIRE_INCORRECT', label: 'Itinéraire incorrect' },
  { value: 'NAVIGATION', label: 'Problème de navigation' },
  { value: 'AUTRE', label: 'Autre' },
];
const STATUSES: Status[] = ['NOUVEAU', 'EN_COURS', 'RESOLU', 'REJETE'];
const categoryLabel = (value: string) => CATEGORIES.find((c) => c.value === value)?.label ?? value;

export default function FeedbackInbox() {
  const { can } = useAuth();
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Status>('NOUVEAU');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);

  const query = new URLSearchParams();
  if (category) query.set('category', category);
  if (status) query.set('status', status);
  const suffix = query.toString();
  const { data, error, loading, forbidden, reload } = useApi<FeedbackResponse>(`feedback${suffix ? `?${suffix}` : ''}`, 60_000);
  const selected = data?.feedback.find((f) => f.id === selectedId) ?? null;
  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  function open(f: Feedback) {
    setSelectedId(f.id);
    setDraft(f.status);
    setMsg(null);
  }

  async function save() {
    if (!selected || draft === selected.status) return;
    setBusy(true);
    setMsg(null);
    try {
      await api(`feedback/${selected.id}`, { method: 'PATCH', body: { status: draft } });
      await reload();
      setMsg({ kind: 'ok', text: 'Statut mis à jour. La modification est conservée dans le journal d’audit.' });
    } catch (e) {
      setMsg({ kind: 'danger', text: (e as ApiError).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Retours utilisateurs"
        subtitle="Problèmes signalés volontairement depuis l’application. Ces retours ne modifient ni les itinéraires ni les statistiques de trafic."
        actions={<>
          <select aria-label="Filtrer par catégorie" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Toutes les catégories</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select aria-label="Filtrer par statut" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </>}
      />

      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Total" value={total} />
        <Stat label="À traiter" value={counts.NOUVEAU ?? 0} tone={(counts.NOUVEAU ?? 0) > 0 ? 'warn' : undefined} hint="Statut NOUVEAU" />
        <Stat label="En cours" value={counts.EN_COURS ?? 0} />
        <Stat label="Résolus" value={counts.RESOLU ?? 0} tone="ok" />
        <Stat label="Rejetés" value={counts.REJETE ?? 0} />
      </div>

      {selected && (
        <div className="mb-4">
          <Panel title="Détail du retour" right={<Button onClick={() => setSelectedId(null)}>Fermer</Button>}>
            <div className="grid gap-4 md:grid-cols-4">
              <div><div className="font-mono text-[11px] uppercase tracking-wide text-muted">Reçu le</div><div className="mt-1 text-sm">{fmt(selected.createdAt)}</div></div>
              <div><div className="font-mono text-[11px] uppercase tracking-wide text-muted">Catégorie</div><div className="mt-1 text-sm">{categoryLabel(selected.category)}</div></div>
              <div><div className="font-mono text-[11px] uppercase tracking-wide text-muted">Statut</div><div className="mt-1"><Badge value={selected.status} /></div></div>
              <div><div className="font-mono text-[11px] uppercase tracking-wide text-muted">Dernière modification</div><div className="mt-1 text-sm">{selected.statusUpdatedAt ? `${fmt(selected.statusUpdatedAt)}${selected.statusUpdatedBy ? ` · ${selected.statusUpdatedBy}` : ''}` : '—'}</div></div>
            </div>
            <div className="mt-5">
              <div className="font-mono text-[11px] uppercase tracking-wide text-muted">Description</div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{selected.description}</p>
            </div>
            <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <label className="text-sm text-muted">
                <span className="mb-1 block font-mono text-[11px] uppercase tracking-wide">Nouveau statut</span>
                <select value={draft} onChange={(e) => setDraft(e.target.value as Status)} disabled={!can('admin.feedback.write') || busy}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              {can('admin.feedback.write')
                ? <Button variant="primary" disabled={busy || draft === selected.status} onClick={save}>Enregistrer le statut</Button>
                : <span className="text-sm text-muted">Consultation seule : votre rôle ne permet pas de modifier le statut.</span>}
            </div>
            <p className="mt-3 text-xs text-muted">Chaque changement de statut est journalisé avec l’administrateur, l’ancien statut et le nouveau.</p>
          </Panel>
        </div>
      )}

      <Panel>
        {(counts.NOUVEAU ?? 0) > 0 && (
          <div className="mb-4"><Notice>{counts.NOUVEAU} retour{(counts.NOUVEAU ?? 0) > 1 ? 's' : ''} au statut NOUVEAU nécessite{(counts.NOUVEAU ?? 0) > 1 ? 'nt' : ''} un premier traitement.</Notice></div>
        )}
        <State loading={loading} error={error} forbidden={forbidden}>
          <Table head={['Reçu le', 'Catégorie', 'Statut', 'Description', 'Détail']} empty="Aucun retour pour ces filtres.">
            {data?.feedback.map((f) => (
              <tr key={f.id}>
                <Td mono>{fmt(f.createdAt)}</Td>
                <Td>{categoryLabel(f.category)}</Td>
                <Td><Badge value={f.status} /></Td>
                <Td><div className="max-w-xl truncate" title={f.description}>{f.description}</div></Td>
                <Td><Button onClick={() => open(f)}>Consulter</Button></Td>
              </tr>
            ))}
          </Table>
        </State>
      </Panel>
    </>
  );
}
