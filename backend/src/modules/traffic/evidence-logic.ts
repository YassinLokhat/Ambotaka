import { angleDiff } from './traffic-logic';

export type EvidenceKind = 'TRAFFIC' | 'PROFILE' | 'INCIDENT';

export interface Evidence {
  kind: EvidenceKind;
  delaySeconds: number;
  confidence: number;
  label: string;
  distanceAheadMeters?: number;
  /** Preuve issue de la simulation de démonstration : à ne jamais présenter comme une mesure réelle. */
  simulated?: boolean;
  /** Incident confirmé empêchant l'emprunt du tronçon. */
  blocking?: boolean;
}

export interface TrafficRow {
  mean_speed_kph: number; free_flow_kph: number | null; direction: number; seg_len: number;
  seg_az: number; route_az: number; confidence: number;
}

/**
 * Retard dû à un tronçon mesuré. La référence est min(vitesse libre, vitesse moyenne déjà supposée par le fournisseur
 * sur cet itinéraire) : on ne compte pas deux fois un ralentissement que le fournisseur a déjà intégré.
 */
export function trafficDelaySeconds(r: TrafficRow, routeAvgKph: number): number {
  if (!r.free_flow_kph || r.free_flow_kph <= 0) return 0; // pas de référence => pas d'estimation
  const base = Math.min(r.free_flow_kph, routeAvgKph);
  const obs = Math.max(r.mean_speed_kph, 3);
  return Math.max(0, r.seg_len / (obs / 3.6) - r.seg_len / (base / 3.6));
}

/** Un agrégat de sens 0 s'applique aux deux sens ; sinon le sens doit correspondre à celui de l'itinéraire. */
export function directionMatches(statDirection: number, segAz: number, routeAz: number): boolean {
  if (statDirection === 0) return true;
  const routeDir = angleDiff(routeAz, segAz) <= 90 ? 1 : -1;
  return statDirection === routeDir;
}

/** Confiance = moyenne des confiances des preuves pondérée par leur retard (formule initiale à calibrer). */
export function evidenceConfidence(ev: Evidence[]): number {
  const total = ev.reduce((s, e) => s + e.delaySeconds, 0);
  if (total <= 0) return 0;
  return Math.round((ev.reduce((s, e) => s + e.delaySeconds * e.confidence, 0) / total) * 100) / 100;
}
