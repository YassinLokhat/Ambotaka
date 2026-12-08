import { PARAM_DEFAULTS as p } from '../src/shared/parameters/parameters.service';
import { overlapFraction } from '../src/modules/recommendations/geo';
import {
  decide, directionMatches, evidenceConfidence, MinIntervalLimiter, trafficDelaySeconds,
} from '../src/modules/recommendations/reco-logic';
import { scoreRoutes } from '../src/modules/recommendations/multicriteria-logic';

const row = { mean_speed_kph: 8, free_flow_kph: 50, direction: 1, seg_len: 150, seg_az: 0, route_az: 0, confidence: 0.8 };

describe('logique de recommandation', () => {
  it('retard mesuré par rapport à la vitesse déjà supposée par le fournisseur', () => {
    const slowProvider = trafficDelaySeconds(row, 13);   // fournisseur déjà lent => petit retard
    const fastProvider = trafficDelaySeconds(row, 40);   // fournisseur rapide => grand retard
    expect(fastProvider).toBeGreaterThan(slowProvider);
    expect(trafficDelaySeconds({ ...row, mean_speed_kph: 60 }, 40)).toBe(0);      // plus rapide que prévu : pas de retard
    expect(trafficDelaySeconds({ ...row, free_flow_kph: null }, 40)).toBe(0);     // pas de référence : pas d'estimation
  });
  it('sens de circulation', () => {
    expect(directionMatches(0, 0, 180)).toBe(true);
    expect(directionMatches(1, 10, 20)).toBe(true);
    expect(directionMatches(-1, 10, 20)).toBe(false);
    expect(directionMatches(-1, 10, 190)).toBe(true);
  });
  it('pas de recommandation sans retard documenté (REC-005)', () => {
    expect(decide(900, 400, [], p)).toEqual({ ok: false, reason: 'NO_DATA' });
  });
  it('gain insuffisant ou confiance faible => aucune recommandation', () => {
    const ev = [{ kind: 'TRAFFIC' as const, delaySeconds: 300, confidence: 0.9, label: 'x' }];
    expect(decide(900, 850, ev, p)).toEqual({ ok: false, reason: 'NO_BETTER_ROUTE' });
    expect(decide(900, 400, [{ ...ev[0], confidence: 0.2 }], p)).toEqual({ ok: false, reason: 'LOW_CONFIDENCE' });
    expect(decide(900, 400, ev, p)).toMatchObject({ ok: true, gain: 500 });
  });
  it('confiance pondérée par le retard', () => {
    expect(evidenceConfidence([
      { kind: 'TRAFFIC', delaySeconds: 300, confidence: 1, label: '' },
      { kind: 'INCIDENT', delaySeconds: 100, confidence: 0.2, label: '' },
    ])).toBe(0.8);
  });
  it('limiteur d’intervalle', () => {
    let t = 0;
    const l = new MinIntervalLimiter(() => t);
    expect(l.allow('a', 30_000)).toBe(true);
    t = 10_000; expect(l.allow('a', 30_000)).toBe(false);
    expect(l.allow('b', 30_000)).toBe(true);
    t = 31_000; expect(l.allow('a', 30_000)).toBe(true);
  });
  it('recouvrement d’itinéraires', () => {
    const a: [number, number][] = [[47.52, -18.92], [47.52, -18.9]];
    const near: [number, number][] = [[47.52005, -18.92], [47.52005, -18.9]];
    const far: [number, number][] = [[47.53, -18.92], [47.53, -18.9]];
    expect(overlapFraction(a, near, 40)).toBe(1);
    expect(overlapFraction(a, far, 40)).toBe(0);
  });
  it('normalise les cinq critères et évite la division par zéro', () => {
    const estimation = (duration: number, congestionSegments = 0) => ({
      providerDurationSeconds: duration,
      estimatedDurationSeconds: duration,
      estimationSource: 'DUREE_REFERENCE' as const,
      estimationSources: [],
      confidence: 0.8,
      coverage: 0.8,
      dataInsufficient: false,
      trafficDataMode: 'REEL' as const,
      evidence: [],
      profileSlot: null,
      congestionSegments,
      incidentCount: 0,
    });
    const route = (id: string, distance: number) => ({
      id, distanceMeters: distance, durationSeconds: 600,
      geometry: { type: 'LineString' as const, coordinates: [] as [number, number][] }, steps: [],
    });
    const scored = scoreRoutes([
      { route: route('a', 1000), estimation: estimation(600, 1) },
      { route: route('b', 1200), estimation: estimation(720, 3) },
    ], p);
    expect(scored[0].route.id).toBe('a');
    expect(scored[0].criteria.time).toBeGreaterThan(scored[1].criteria.time);
    expect(scored[0].criteria.congestion).toBeGreaterThan(scored[1].criteria.congestion);
    expect(scored[0].criteria.reliability).toBeGreaterThanOrEqual(0);
    expect(scoreRoutes([
      { route: route('a', 1000), estimation: estimation(600, 1) },
      { route: route('b', 1000), estimation: estimation(600, 1) },
    ], p)[0].criteria.time).toBe(100);
  });
});
