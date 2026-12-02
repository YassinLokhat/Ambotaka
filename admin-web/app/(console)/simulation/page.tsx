'use client';
import { useState } from 'react';
import { Badge, Button, fmt, Notice, Panel, PageHeader, State, Table, Td } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError, useApi } from '@/lib/client';

type Scenario = 'calme' | 'matin' | 'soir' | 'demo_recommandation';
interface Run {
  id: string;
  scenario: Scenario;
  seed: number;
  status: 'RUNNING' | 'STOPPED' | 'INTERROMPU';
  started_at: string;
  stopped_at: string | null;
  last_tick_at: string | null;
  segments_written: number;
  created_by: string | null;
  last_error: string | null;
}
interface SimulationStatus {
  activeRunId: string | null;
  enabled: boolean;
  productionAllowed: boolean;
  runs: Run[];
}

const SCENARIOS: { value: Scenario; label: string; description: string }[] = [
  { value: 'calme', label: 'Circulation calme', description: 'Flux proche de la vitesse de référence.' },
  { value: 'matin', label: 'Heure de pointe du matin', description: 'Ralentissements simulés sur le réseau.' },
  { value: 'soir', label: 'Heure de pointe du soir', description: 'Congestion simulée plus marquée.' },
  { value: 'demo_recommandation', label: 'Démo de recommandation', description: 'Ralentissement localisé pour tester les recommandations.' },
];

export default function SimulationPage() {
  const { can } = useAuth();
  const { data, error, loading, forbidden, reload } = useApi<SimulationStatus>('simulation', 15_000);
  const [scenario, setScenario] = useState<Scenario>('demo_recommandation');
  const [seed, setSeed] = useState('261130');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const canWrite = can('admin.simulation.write');

  async function start() {
    setBusy(true);
    setMessage(null);
    try {
      await api('simulation/start', {
        method: 'POST',
        body: { scenario, seed: Number(seed) },
      });
      await reload();
      setMessage({ kind: 'ok', text: 'Simulation démarrée. Les données simulées sont identifiées comme telles.' });
    } catch (e) {
      setMessage({ kind: 'danger', text: (e as ApiError).message });
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    setMessage(null);
    try {
      await api('simulation/stop', { method: 'POST' });
      await reload();
      setMessage({ kind: 'ok', text: 'Simulation arrêtée et données simulées retirées du trafic publié.' });
    } catch (e) {
      setMessage({ kind: 'danger', text: (e as ApiError).message });
    } finally {
      setBusy(false);
    }
  }

  const active = data?.runs.find((run) => run.status === 'RUNNING');

  return (
    <>
      <PageHeader title="Simulation du trafic" subtitle="Génère un trafic synthétique pour tester les agrégats et les recommandations. Les mesures simulées restent étiquetées." />
      {message && <div className="mb-4"><Notice kind={message.kind}>{message.text}</Notice></div>}
      <State loading={loading} error={error} forbidden={forbidden}>
        {data && (
          <div className="space-y-6">
            {(!data.enabled || !data.productionAllowed) && (
              <Notice kind="danger">
                Simulation indisponible : activez <code>simulation.enabled</code> et, en production, <code>simulation.allowProduction</code> dans la configuration. Les changements sont audités.
              </Notice>
            )}
            <Panel title="État">
              <div className="flex flex-wrap items-center gap-3">
                <Badge value={active ? 'RUNNING' : 'STOPPED'} />
                <span className="text-sm text-muted">
                  {active
                    ? `Scénario ${active.scenario} · dernier tick ${fmt(active.last_tick_at)} · ${active.segments_written} écritures`
                    : 'Aucune simulation en cours.'}
                </span>
                {canWrite && (active
                  ? <Button variant="danger" disabled={busy} onClick={stop}>Arrêter</Button>
                  : <div className="ml-auto flex flex-wrap items-end gap-3">
                    <label className="text-xs text-muted">
                      Scénario
                      <select className="mt-1 block min-w-56" value={scenario} disabled={busy || !data.enabled || !data.productionAllowed}
                        onChange={(e) => setScenario(e.target.value as Scenario)}>
                        {SCENARIOS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </label>
                    <label className="text-xs text-muted">
                      Graine
                      <input className="mt-1 block w-32 font-mono" type="number" min={0} max={2147483647} step={1}
                        value={seed} disabled={busy} onChange={(e) => setSeed(e.target.value)} />
                    </label>
                    <Button variant="primary" disabled={busy || !data.enabled || !data.productionAllowed
                      || !Number.isInteger(Number(seed)) || Number(seed) < 0 || Number(seed) > 2147483647} onClick={start}>
                      {busy ? 'En cours…' : 'Démarrer'}
                    </Button>
                  </div>
                )}
              </div>
            </Panel>

            <Panel title="Scénarios disponibles">
              <ul className="grid gap-3 md:grid-cols-2">
                {SCENARIOS.map((option) => (
                  <li key={option.value} className="rounded-lg border border-line bg-panel2 p-3">
                    <div className="font-semibold">{option.label}</div>
                    <div className="mt-1 text-sm text-muted">{option.description}</div>
                    <code className="mt-2 block font-mono text-xs text-muted">{option.value}</code>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">Chaque tick utilise une graine déterministe et respecte la fenêtre et la durée de validité configurées.</p>
            </Panel>

            <Panel title="Historique des exécutions">
              <Table head={['Scénario', 'État', 'Démarrée', 'Dernier tick', 'Écritures', 'Administrateur']}>
                {data.runs.map((run) => (
                  <tr key={run.id}>
                    <Td>{run.scenario}</Td><Td><Badge value={run.status} /></Td><Td>{fmt(run.started_at)}</Td>
                    <Td>{fmt(run.last_tick_at)}</Td><Td mono>{run.segments_written}</Td><Td>{run.created_by ?? '—'}</Td>
                  </tr>
                ))}
              </Table>
              {data.runs.some((run) => run.last_error) && (
                <div className="mt-4 space-y-2">
                  {data.runs.filter((run) => run.last_error).map((run) => (
                    <Notice key={run.id} kind="danger">{run.scenario} · {run.last_error}</Notice>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        )}
      </State>
    </>
  );
}
