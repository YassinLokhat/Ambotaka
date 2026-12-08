let distanceUnit: 'km' | 'mi' = 'km';

export function setDistanceUnit(unit: 'km' | 'mi') {
  distanceUnit = unit;
}

export function formatDuration(s: number): string {
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
export function formatDistance(m: number): string {
  if (distanceUnit === 'mi') {
    return m < 1609.344 ? `${Math.round(m / 0.3048)} ft` : `${(m / 1609.344).toFixed(1)} mi`;
  }
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}
/** Provenance de l'estimation (RM-24/RM-30/RM-31) : ne jamais présenter une référence comme une mesure. */
export function routeProvenance(r: { estimationSource: string; estimationConfidence?: number }): string {
  const label = provenance(r.estimationSource);
  return r.estimationConfidence !== undefined && r.estimationConfidence > 0
    ? `${label} · confiance ${Math.round(r.estimationConfidence * 100)} %`
    : label;
}
export function provenance(src: string): string {
  switch (src) {
    case 'TRAFIC_RECENT': return 'Estimation avec trafic récent';
    case 'PROFIL_HISTORIQUE': return 'Estimation d’après le profil historique';
    case 'DUREE_REFERENCE': return 'Durée de référence · trafic non vérifié';
    default: return 'Estimation indisponible';
  }
}
