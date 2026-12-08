'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Badge, Button, fmt, Notice, Panel, PageHeader, Stat, State } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError, useApi } from '@/lib/client';
import type { MapPoint, MapTraffic } from '@/components/application-map';

type SimulationScenario = 'REALISTE' | 'FLUIDE' | 'DENSE' | 'HEURE_POINTE';
interface SimulationRun { id: string; scenario: SimulationScenario; status: string; startedAt: string; stoppedAt: string | null; lastTickAt: string | null; segmentsWritten: number }
interface SimulationStatus {
  enabled: boolean; environmentEnabled: boolean; production: boolean; productionAllowed: boolean;
  running: boolean; run: SimulationRun | null;
  network: { totalSegments: number; usableSegments: number };
  data: { simulatedFreshSegments: number; realFreshSegments: number; lastSimulatedAt: string | null; lastRealAt: string | null };
  params: { tickSeconds: number; validityMinutes: number; maxSegments: number; confidence: number; retentionHours: number };
  warning: string;
}
interface Summary {
  freshSegmentsByState: Record<string, number>;
  simulatedSegmentsByState?: Record<string, number>;
  networkSegments: number;
  lastComputedAt: string | null;
  lastSimulatedAt?: string | null;
  observationsLastHour: number;
  contributorsLastHour: number;
  simulation?: SimulationRun | null;
}
interface ProfilesStatus {
  enabled: boolean; windowDays: number; minSamples: number; minConfidence: number;
  total: number; usable: number; coverageSegments: number; lastComputedAt: string | null;
  byDay: { dayOfWeek: number; total: number; usable: number }[];
  lastRun: { id: string; status: string; windowDays: number; startedAt: string; finishedAt: string | null; profilesWritten: number; error: string | null } | null;
}

const STATES = ['FLUIDE', 'RALENTI', 'CONGESTIONNE', 'INCONNU'];
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const totalOf = (m?: Record<string, number>) => Object.values(m ?? {}).reduce((a, b) => a + b, 0);
const MAP_CENTRE: MapPoint = { lat: -18.9085, lon: 47.5215 };
const ApplicationMap = dynamic(() => import('@/components/application-map'), {
  ssr: false,
  loading: () => <div className="grid h-full min-h-[360px] place-items-center text-sm text-muted">Chargement de la carte…</div>,
});

export default function Traffic() {
  const { can } = useAuth();
  const { data, error, loading, forbidden, reload: reloadSummary } = useApi<Summary>('traffic/summary', 30_000);
  const canReadSimulation = can('admin.simulation.read');
  const canControlSimulation = can('admin.simulation.write');
  const simulation = useApi<SimulationStatus>(canReadSimulation || canControlSimulation ? 'simulation' : null, 15_000);
  const simulationMap = useApi<{ segments: MapTraffic[] }>(
    canReadSimulation ? 'simulation/segments' : null,
    15_000,
  );
  const profiles = useApi<ProfilesStatus>('traffic/profiles', 60_000);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [simulationBusy, setSimulationBusy] = useState(false);
  const [profilesBusy, setProfilesBusy] = useState(false);
  const [scenario, setScenario] = useState<SimulationScenario>('REALISTE');
  const realTotal = totalOf(data?.freshSegmentsByState);
  const simTotal = totalOf(data?.simulatedSegmentsByState);
  const simRunning = simulation.data?.running ?? data?.simulation?.status === 'RUNNING';
  const writable = can('admin.traffic.write');

  async function changeSimulation(action: 'start' | 'stop') {
    if (action === 'stop' && !window.confirm('Arrêter la simulation ? Les agrégats simulés actuels seront supprimés.')) return;
    setMsg(null);
    setSimulationBusy(true);
    try {
      await api<SimulationStatus>(`simulation/${action}`, {
        method: 'POST',
        ...(action === 'start' ? { body: { scenario } } : {}),
      });
      setMsg({ kind: 'ok', text: action === 'start' ? 'Simulation démarrée depuis la console.' : 'Simulation arrêtée depuis la console.' });
      await Promise.all([simulation.reload(), simulationMap.reload(), reloadSummary()]);
    } catch (e) {
      setMsg({ kind: 'danger', text: (e as ApiError).message });
      await simulation.reload();
    } finally { setSimulationBusy(false); }
  }

  async function recompute() {
    setMsg(null); setProfilesBusy(true);
    try {
      const r = await api<{ profilesWritten: number; windowDays: number }>('traffic/profiles/recompute', { method: 'POST' });
      setMsg({ kind: 'ok', text: `Recalcul terminé : ${r.profilesWritten} profil(s) écrit(s) sur ${r.windowDays} jours. Opération auditée.` });
      await profiles.reload();
    } catch (e) {
      setMsg({ kind: 'danger', text: (e as ApiError).message });
    } finally { setProfilesBusy(false); }
  }

  return (
    <>
      <PageHeader title="Trafic agrégé" subtitle="Vue d’ensemble uniquement : la console n’affiche jamais de position individuelle." />
      {(canReadSimulation || canControlSimulation) && (
        <div className="mb-6">
          <State loading={simulation.loading} error={simulation.error} forbidden={simulation.forbidden}>
            {simulation.data && (
              <Panel
                title="Simulation de trafic"
                right={<Badge value={simRunning ? 'EN_COURS' : 'ARRETEE'} />}
              >
                <div className="space-y-4">
                  <Notice kind={simulation.data.enabled ? 'muted' : 'danger'}>
                    <strong>Données de démonstration — jamais des mesures réelles.</strong>{' '}
                    {simulation.data.warning}
                    {!simulation.data.enabled && ' Autorisez-la avec SIMULATION_ENABLED=true et SIMULATION_ALLOW_PRODUCTION=true dans le service API Render ; cela ne démarre pas le run.'}
                  </Notice>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <Stat label="État" value={simRunning ? 'En cours' : 'Arrêtée'} tone={simRunning ? 'ok' : undefined} />
                    <Stat label="Scénario" value={simulation.data.run?.scenario ?? '—'} />
                    <Stat label="Tronçons frais simulés" value={simulation.data.data.simulatedFreshSegments} />
                    <Stat label="Dernier cycle" value={fmt(simulation.data.run?.lastTickAt)} />
                  </div>
                  {simulation.data.network.usableSegments === 0 && (
                    <Notice kind="danger">
                      Aucun tronçon routier exploitable autour d’Antananarivo ({simulation.data.network.totalSegments} au total).
                      L’import automatique s’exécute au démarrage de l’API ;
                      vérifiez le fichier ROAD_NETWORK_FILE et les logs Render, puis redéployez l’API.
                    </Notice>
                  )}
                  <p className="text-xs text-muted">
                    {simulation.data.network.usableSegments} tronçon(s) exploitables dans la zone · cycle toutes les {simulation.data.params.tickSeconds} s · validité {simulation.data.params.validityMinutes} min · confiance affichée {Math.round(simulation.data.params.confidence * 100)} %.
                  </p>
                  {simRunning && canReadSimulation && (
                    <section aria-label="Aperçu cartographique de la simulation">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Aperçu cartographique · simulation uniquement</h3>
                        <span className="text-xs text-muted" role="status" aria-live="polite">
                          {simulationMap.loading && !simulationMap.data
                            ? 'Chargement des tronçons…'
                            : `${simulationMap.data?.segments.length ?? 0} tronçons simulés · actualisation toutes les 15 s`}
                        </span>
                      </div>
                      {simulationMap.error && <Notice kind="danger">{simulationMap.error.message}</Notice>}
                      <div className="traffic-admin-map relative h-[min(60vh,560px)] min-h-[360px] overflow-hidden rounded-xl border border-line">
                        <ApplicationMap
                          origin={MAP_CENTRE}
                          destination={null}
                          routeCoordinates={[]}
                          incidents={[]}
                          traffic={simulationMap.data?.segments ?? []}
                          onMapPick={() => undefined}
                          onPressIncident={() => undefined}
                        />
                        <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg border border-line bg-panel/95 px-3 py-2 text-xs font-semibold shadow-lg">
                          SIMULATION — données fictives
                        </div>
                      </div>
                    </section>
                  )}
                  {canControlSimulation && (
                    <div className="flex flex-wrap items-end gap-3">
                      {!simRunning && (
                        <label className="grid gap-1 text-sm">
                          Scénario
                          <select
                            className="min-h-10 rounded-lg border border-line bg-panel px-3 text-white"
                            value={scenario}
                            onChange={(event) => setScenario(event.target.value as SimulationScenario)}
                            disabled={simulationBusy || !simulation.data.enabled}
                          >
                            <option value="REALISTE">Réaliste</option>
                            <option value="FLUIDE">Fluide</option>
                            <option value="DENSE">Dense</option>
                            <option value="HEURE_POINTE">Heure de pointe</option>
                          </select>
                        </label>
                      )}
                      {simRunning
                        ? <Button variant="danger" disabled={simulationBusy} onClick={() => changeSimulation('stop')}>{simulationBusy ? 'Arrêt…' : 'Arrêter la simulation'}</Button>
                        : <Button variant="primary" disabled={simulationBusy || !simulation.data.enabled || !simulation.data.network.usableSegments} onClick={() => changeSimulation('start')}>{simulationBusy ? 'Démarrage…' : 'Démarrer la simulation'}</Button>}
                    </div>
                  )}
                  {simulation.error && <Notice kind="danger">{simulation.error.message}</Notice>}
                </div>
              </Panel>
            )}
          </State>
        </div>
      )}
      <State loading={loading} error={error} forbidden={forbidden}>
        {data && (
          <div className="space-y-6">
            {simRunning && (
              <Notice kind="muted">
                <strong>Simulation de démonstration active</strong> — les tronçons simulés ne sont pas des mesures réelles.
                Ils restent séparés des données mesurées et ne comptent ni observations ni contributeurs.
              </Notice>
            )}
            {realTotal === 0 && (
              <Notice>
                Aucune mesure réelle fraîche : les seuils de publication ne sont pas atteints.
                {simTotal > 0 ? ' Les tronçons affichés ci-dessous sont issus de la simulation.' : ' L’absence de mesure n’est jamais présentée comme une circulation fluide.'}
              </Notice>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Stat label="Réseau importé" value={data.networkSegments} hint="tronçons" tone={data.networkSegments === 0 ? 'danger' : undefined} />
              <Stat label="Tronçons mesurés" value={realTotal} hint="données réelles" />
              <Stat label="Tronçons simulés" value={simTotal} hint={simRunning ? 'démonstration' : 'aucun run actif'} tone={simTotal > 0 ? 'warn' : undefined} />
              <Stat label="Observations (1 h)" value={data.observationsLastHour} />
              <Stat label="Contributeurs (1 h)" value={data.contributorsLastHour} />
            </div>
            <Panel title="Trafic réel — répartition des tronçons frais">
              <div className="flex flex-wrap items-center gap-6">
                {STATES.map((s) => (
                  <div key={s} className="flex items-center gap-3"><Badge value={s} /><span className="font-mono text-2xl font-bold">{data.freshSegmentsByState[s] ?? 0}</span></div>
                ))}
              </div>
              <p className="mt-4 font-mono text-xs text-muted">Dernier calcul réel : {fmt(data.lastComputedAt)}</p>
            </Panel>
            {simTotal > 0 && (
              <Panel title="Trafic simulé — démonstration" right={simRunning ? <Badge value="SIMULE" /> : undefined}>
                <div className="flex flex-wrap items-center gap-6">
                  {STATES.map((s) => (
                    <div key={s} className="flex items-center gap-3"><Badge value={s} /><span className="font-mono text-2xl font-bold">{data.simulatedSegmentsByState?.[s] ?? 0}</span></div>
                  ))}
                </div>
                <p className="mt-4 font-mono text-xs text-muted">
                  Dernier tick simulé : {fmt(data.lastSimulatedAt)}
                  {data.simulation ? ' · scénario ' + data.simulation.scenario : ''}
                </p>
              </Panel>
            )}
          </div>
        )}
      </State>

      {msg && <div className="mt-6"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
      <div className="mt-6">
        <State loading={profiles.loading} error={profiles.error} forbidden={profiles.forbidden}>
          {profiles.data && (
            <Panel
              title="Profils historiques — RM-25 à RM-31"
              right={writable && (
                <Button variant="primary" disabled={profilesBusy || !profiles.data.enabled} onClick={recompute}>
                  {profilesBusy ? 'Recalcul…' : 'Recalculer maintenant'}
                </Button>
              )}
            >
              {!profiles.data.enabled && <Notice>Calcul désactivé par <code>profiles.enabled=0</code>.</Notice>}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Profils stockés" value={profiles.data.total} hint={`${profiles.data.coverageSegments} tronçon(s)`} />
                <Stat label="Profils exploitables" value={profiles.data.usable} hint={`confiance ≥ ${profiles.data.minConfidence} · ≥ ${profiles.data.minSamples} fenêtres`} tone={profiles.data.usable === 0 ? 'warn' : 'ok'} />
                <Stat label="Fenêtre glissante" value={profiles.data.windowDays} hint="jours" />
                <Stat label="Dernier calcul" value={profiles.data.lastComputedAt ? fmt(profiles.data.lastComputedAt) : 'jamais'} />
              </div>
              <p className="mt-4 text-xs text-muted">
                Construits uniquement à partir des agrégats <strong>réels</strong> (<code>simulated=false</code>) :
                la simulation de démonstration n’alimente jamais les profils. En démonstration pure, cette table reste vide.
              </p>
              {profiles.data.byDay.length > 0 && (
                <table className="mt-4 w-full text-sm">
                  <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2">Jour</th><th>Profils</th><th>Exploitables</th></tr></thead>
                  <tbody>
                    {profiles.data.byDay.map((d) => (
                      <tr key={d.dayOfWeek} className="border-b border-line/60">
                        <td className="py-1.5">{DAYS[d.dayOfWeek - 1] ?? d.dayOfWeek}</td>
                        <td className="font-mono">{d.total}</td>
                        <td className="font-mono">{d.usable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {profiles.data.lastRun && (
                <p className="mt-4 font-mono text-xs text-muted">
                  Dernier run : {profiles.data.lastRun.status} · {profiles.data.lastRun.profilesWritten} profil(s) · démarré {fmt(profiles.data.lastRun.startedAt)}
                  {profiles.data.lastRun.error ? ` · erreur : ${profiles.data.lastRun.error}` : ''}
                </p>
              )}
            </Panel>
          )}
        </State>
      </div>
    </>
  );
}
