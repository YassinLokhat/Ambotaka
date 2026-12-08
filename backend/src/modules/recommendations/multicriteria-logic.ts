import { AppParams } from '../../shared/parameters/parameters.service';
import { Evidence } from '../traffic/evidence-logic';
import { RouteEstimation } from '../navigation/estimation.types';
import { RouteResult } from '../navigation/providers/types';

export interface RouteCriteriaScores {
  time: number;
  congestion: number;
  distance: number;
  incidents: number;
  reliability: number;
}

export interface ScoredRoute {
  route: RouteResult;
  estimation: RouteEstimation;
  total: number;
  criteria: RouteCriteriaScores;
  blocked: boolean;
  explanation: string[];
}

const clamp = (n: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, n));

function minimize(values: number[], index: number): number {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return 100;
  return clamp(100 * (max - values[index]) / (max - min));
}

function evidenceDelay(evidence: Evidence[], kind?: Evidence['kind']): number {
  return evidence
    .filter((item) => !kind || item.kind === kind)
    .reduce((sum, item) => sum + item.delaySeconds, 0);
}

export function scoreRoutes(
  candidates: Array<{ route: RouteResult; estimation: RouteEstimation }>,
  p: AppParams,
): ScoredRoute[] {
  if (!candidates.length) return [];

  const times = candidates.map((c) => c.estimation.estimatedDurationSeconds);
  const distances = candidates.map((c) => c.route.distanceMeters);
  const congestion = candidates.map((c) =>
    (c.estimation.congestionSegments ?? 0) + evidenceDelay(c.estimation.evidence, 'TRAFFIC') / 300);
  const incidents = candidates.map((c) =>
    (c.estimation.incidentCount ?? 0) + evidenceDelay(c.estimation.evidence, 'INCIDENT') / 300);

  return candidates.map((candidate, index) => {
    const criteria: RouteCriteriaScores = {
      time: minimize(times, index),
      congestion: minimize(congestion, index),
      distance: minimize(distances, index),
      incidents: minimize(incidents, index),
      reliability: clamp((candidate.estimation.confidence ?? 0) * (candidate.estimation.coverage ?? 0) * 100),
    };

    const weights = {
      time: p['reco.weight.time'],
      congestion: p['reco.weight.congestion'],
      incidents: p['reco.weight.incidents'],
      distance: p['reco.weight.distance'],
      reliability: p['reco.weight.reliability'],
    };
    const total = clamp(
      criteria.time * weights.time
      + criteria.congestion * weights.congestion
      + criteria.incidents * weights.incidents
      + criteria.distance * weights.distance
      + criteria.reliability * weights.reliability,
    );

    const blocked = candidate.estimation.evidence.some((item) =>
      item.kind === 'INCIDENT' && item.blocking === true);
    const explanation: string[] = [];
    if (criteria.time >= 75) explanation.push('parmi les durées les plus favorables');
    if (criteria.congestion >= 75) explanation.push('congestion limitée');
    if (criteria.distance >= 75) explanation.push('distance contenue');
    if (criteria.reliability >= 60) explanation.push('données relativement fiables');
    if (candidate.estimation.trafficDataMode === 'SIMULE') {
      explanation.push('trafic simulé pour la démonstration');
    }

    return { route: candidate.route, estimation: candidate.estimation, total, criteria, blocked, explanation };
  });
}
