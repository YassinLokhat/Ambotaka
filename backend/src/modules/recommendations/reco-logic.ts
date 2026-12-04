import { AppParams } from '../../shared/parameters/parameters.service';
import {
  directionMatches, Evidence, evidenceConfidence, trafficDelaySeconds,
} from '../traffic/evidence-logic';

export { directionMatches, evidenceConfidence, trafficDelaySeconds } from '../traffic/evidence-logic';
export type { Evidence, TrafficRow } from '../traffic/evidence-logic';

export type NoRecoReason = 'NO_DATA' | 'NO_BETTER_ROUTE' | 'LOW_CONFIDENCE';

export function decide(
  currentAdjusted: number, bestAltAdjusted: number, currentEvidence: Evidence[], p: AppParams,
): { ok: true; gain: number; confidence: number } | { ok: false; reason: NoRecoReason } {
  if (!currentEvidence.some((e) => e.delaySeconds > 0)) return { ok: false, reason: 'NO_DATA' }; // REC-005
  const gain = currentAdjusted - bestAltAdjusted;
  if (gain < p['reco.minGainSeconds'] || gain < p['reco.minGainRatio'] * currentAdjusted) {
    return { ok: false, reason: 'NO_BETTER_ROUTE' };
  }
  const confidence = evidenceConfidence(currentEvidence);
  if (confidence < p['reco.minConfidence']) return { ok: false, reason: 'LOW_CONFIDENCE' };
  return { ok: true, gain: Math.round(gain), confidence };
}

export function formatMotif(gainSeconds: number, evidence: Evidence[]): string {
  const mins = Math.max(1, Math.round(gainSeconds / 60));
  const parts = evidence.filter((e) => e.delaySeconds > 0).sort((a, b) => b.delaySeconds - a.delaySeconds)
    .slice(0, 2).map((e) => e.label);
  return `Gain estimé : ${mins} min. ${parts.join(' ; ')}.`;
}

/** Intervalle minimal entre deux évaluations (horloge injectable pour les tests). */
export class MinIntervalLimiter {
  private last = new Map<string, number>();
  constructor(private now: () => number = Date.now) {}
  allow(key: string, intervalMs: number): boolean {
    const t = this.now(), prev = this.last.get(key);
    if (this.last.size > 1000) for (const [k, v] of this.last) if (t - v > 3_600_000) this.last.delete(k);
    if (prev !== undefined && t - prev < intervalMs) return false;
    this.last.set(key, t);
    return true;
  }
}
