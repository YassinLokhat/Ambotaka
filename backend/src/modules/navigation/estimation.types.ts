import type { Evidence } from '../traffic/evidence-logic';

/** Sources d'estimation de RM-24 / RM-31. */
export type SourceEstimation = 'TRAFIC_RECENT' | 'PROFIL_HISTORIQUE' | 'DUREE_REFERENCE' | 'INDISPONIBLE';
export type TrafficDataMode = 'REEL' | 'SIMULE' | 'MIXTE' | 'AUCUNE';

export interface RouteEstimation {
  providerDurationSeconds: number;
  estimatedDurationSeconds: number;
  estimationSource: SourceEstimation;
  /** Toutes les sources effectivement utilisées, pour un itinéraire mixte. */
  estimationSources: SourceEstimation[];
  confidence: number;
  /** Part de la longueur de l'itinéraire couverte par du trafic récent ou un profil. */
  coverage: number;
  /** true si aucune donnée de trafic exploitable n'a été trouvée (durée de référence seule). */
  dataInsufficient: boolean;
  trafficDataMode: TrafficDataMode;
  evidence: Evidence[];
  profileSlot: { dayOfWeek: number; slot: string } | null;
  congestionSegments?: number;
  incidentCount?: number;
  realCoverage?: number;
  simulatedCoverage?: number;
  realDelaySeconds?: number;
  simulatedDelaySeconds?: number;
}
