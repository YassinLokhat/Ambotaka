import { TrafficState, TrafficThresholds, classify } from '../traffic-logic';

/**
 * Simulation de trafic pour la démonstration d'Antananarivo.
 *
 * Le modèle est volontairement déterministe : à graine, segment, sens et instant donnés, la vitesse
 * produite est toujours la même. Il combine une courbe horaire locale, une asymétrie domicile-travail,
 * des points de congestion connus et un bruit lisse. Aucune observation n'est écrite dans
 * gps_observations : les agrégats simulés restent identifiables par simulated = true.
 */

export type SimulationScenario = 'REALISTE' | 'FLUIDE' | 'DENSE' | 'HEURE_POINTE';

export const SIMULATION_SCENARIOS: SimulationScenario[] = ['REALISTE', 'FLUIDE', 'DENSE', 'HEURE_POINTE'];

export interface Hotspot {
  name: string;
  lat: number;
  lon: number;
  radiusMeters: number;
  strength: number;
}

export const ANTANANARIVO_CENTRE = { lat: -18.9085, lon: 47.5215 };

/** Zones indicatives : elles augmentent la congestion probable sans rendre tous les tronçons rouges. */
export const ANTANANARIVO_HOTSPOTS: Hotspot[] = [
  { name: 'Analakely / Tsaralalàna', lat: -18.9085, lon: 47.5215, radiusMeters: 1100, strength: 0.42 },
  { name: 'Behoririka', lat: -18.9025, lon: 47.5260, radiusMeters: 900, strength: 0.38 },
  { name: 'Antanimena', lat: -18.8945, lon: 47.5260, radiusMeters: 1000, strength: 0.36 },
  { name: 'Rond-point d’Anosy', lat: -18.9155, lon: 47.5210, radiusMeters: 900, strength: 0.40 },
  { name: 'Isotry / Ambohijatovo', lat: -18.9180, lon: 47.5180, radiusMeters: 800, strength: 0.28 },
  { name: 'Ankorondrano / Andraharo', lat: -18.8860, lon: 47.5230, radiusMeters: 1400, strength: 0.42 },
  { name: 'Ivandry', lat: -18.8760, lon: 47.5350, radiusMeters: 1300, strength: 0.38 },
  { name: '67 Ha / Ampefiloha', lat: -18.9050, lon: 47.5080, radiusMeters: 1000, strength: 0.22 },
  { name: 'Andravoahangy / Ambatovinaky', lat: -18.8950, lon: 47.5330, radiusMeters: 850, strength: 0.21 },
  { name: 'Mahamasina / Antanimena', lat: -18.9160, lon: 47.5280, radiusMeters: 750, strength: 0.22 },
  { name: 'Ankadifotsy', lat: -18.9030, lon: 47.5270, radiusMeters: 650, strength: 0.18 },
  { name: 'Ambohimanarina / Itaosy', lat: -18.8730, lon: 47.5040, radiusMeters: 950, strength: 0.18 },
  { name: 'Analamahitsy', lat: -18.8780, lon: 47.5450, radiusMeters: 900, strength: 0.16 },
  { name: 'Route d’Ivato', lat: -18.8300, lon: 47.4900, radiusMeters: 1300, strength: 0.15 },
  { name: 'Anosizato', lat: -18.9360, lon: 47.4900, radiusMeters: 1300, strength: 0.42 },
  { name: 'Tanjombato', lat: -18.9650, lon: 47.5250, radiusMeters: 1300, strength: 0.42 },
  { name: 'Andoharanofotsy', lat: -18.9750, lon: 47.5100, radiusMeters: 1100, strength: 0.32 },
  { name: 'Ambohipo', lat: -18.9100, lon: 47.5050, radiusMeters: 700, strength: 0.14 },
];

export interface SimClock {
  /** Heure locale d'Antananarivo (UTC+3), éventuellement figée par un scénario. */
  hour: number;
  dayOfWeek: number;
  epochSeconds: number;
}

export interface SimSegment {
  id: string;
  /** Identifiant du way OSM et de sa ligne, partagé par les morceaux consécutifs. */
  corridorId: string;
  /** Ordre du morceau dans sa ligne OSM. */
  sequence: number;
  freeFlowKph: number;
  oneway: boolean;
  lat: number;
  lon: number;
  /** Azimut du tracé, dans le sens de la géométrie. */
  azimuth: number;
  /** Azimut du milieu du tronçon vers le centre-ville. */
  bearingToCentre: number;
  /** Influence statique des zones congestionnées, entre 0 et 0,85. */
  hotspotInfluence: number;
  lengthM: number;
}

export interface SegmentSpeed {
  segmentId: string;
  direction: 1 | -1;
  speedKph: number;
  state: TrafficState;
}

const DAY = 86_400;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Antananarivo est à UTC+3 toute l'année (pas d'heure d'été). */
export function simulationClock(now: Date, pinnedHour?: number): SimClock {
  const local = new Date(now.getTime() + 3 * 3_600_000);
  const naturalHour =
    local.getUTCHours() + local.getUTCMinutes() / 60 + local.getUTCSeconds() / 3600;
  return {
    hour: pinnedHour === undefined ? naturalHour % 24 : ((pinnedHour % 24) + 24) % 24,
    dayOfWeek: local.getUTCDay(),
    epochSeconds: Math.floor(now.getTime() / 1000),
  };
}

/** Hachage FNV-1a stable, ramené dans [0,1). */
export function hashUnit(...parts: Array<string | number>): number {
  const s = parts.join('|');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4_294_967_296;
}

/** Courbe horaire de vitesse relative à la vitesse libre, un jour ouvré. */
const CURVE: Array<[number, number]> = [
  [0, 0.98], [5, 0.95], [6, 0.78], [7, 0.48], [8, 0.42], [9, 0.55],
  [10, 0.70], [11, 0.76], [12, 0.70], [13, 0.72], [14, 0.74], [15, 0.72],
  [16, 0.60], [17, 0.45], [18, 0.36], [19, 0.42], [20, 0.62], [21, 0.80],
  [22, 0.92], [24, 0.98],
];

export function diurnalRatio(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < CURVE.length; i++) {
    const [h1, r1] = CURVE[i];
    if (h <= h1) {
      const [h0, r0] = CURVE[i - 1];
      const t = (h - h0) / (h1 - h0);
      const smooth = 0.5 - 0.5 * Math.cos(Math.PI * t); // raccord lisse entre les points
      return r0 + (r1 - r0) * smooth;
    }
  }
  return CURVE[CURVE.length - 1][1];
}

/** Dimanche et samedi sont nettement plus fluides ; le vendredi soir est un peu plus chargé. */
export function dayRelief(dayOfWeek: number): number {
  if (dayOfWeek === 0) return 0.55;
  if (dayOfWeek === 6) return 0.35;
  if (dayOfWeek === 5) return -0.05;
  return 0;
}

function peakWeights(hour: number): { morning: number; evening: number; congestion: number } {
  const morning = Math.exp(-(((hour - 7.5) / 1.4) ** 2));
  const evening = Math.exp(-(((hour - 18.0) / 1.7) ** 2));
  const congestion = clamp((1 - diurnalRatio(hour)) / 0.64, 0, 1);
  return { morning, evening, congestion };
}

export function haversineMeters(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearingBetween(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const p1 = aLat * rad;
  const p2 = bLat * rad;
  const dl = (bLon - aLon) * rad;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function angleDifference(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Union des influences gaussiennes : deux zones proches se cumulent sans dépasser le plafond. */
export function hotspotInfluenceAt(lat: number, lon: number, hotspots: Hotspot[] = ANTANANARIVO_HOTSPOTS): number {
  let remain = 1;
  for (const h of hotspots) {
    const d = haversineMeters(lat, lon, h.lat, h.lon);
    const x = d / (h.radiusMeters * 1.15);
    remain *= 1 - h.strength * Math.exp(-x * x);
  }
  return clamp(1 - remain, 0, 0.85);
}

/**
 * Vitesses d'un tronçon dans les deux sens possibles. Les routes à sens unique ne produisent qu'un sens.
 * Aucune donnée d'incident n'entre dans ce calcul (décision D3).
 */
export function segmentSpeeds(
  segment: SimSegment,
  scenario: SimulationScenario,
  clock: SimClock,
  seed: number,
  thresholds: TrafficThresholds,
): SegmentSpeed[] {
  // Le scénario HEURE_POINTE fige la courbe à 18 h, quel que soit l'instant réel du tick.
  const hour = scenario === 'HEURE_POINTE' ? 18 : clock.hour;
  const relief = dayRelief(clock.dayOfWeek);
  const base = clamp(1 - (1 - diurnalRatio(hour)) * (1 - relief), 0.12, 1);
  const scenarioRatio =
    scenario === 'FLUIDE' ? 0.98 + 0.02 * base
      : scenario === 'DENSE' ? 0.42 + 0.48 * base
        : 0.3 + 0.7 * base; // REALISTE et HEURE_POINTE (l'heure est déjà figée à 18 h)
  const w = peakWeights(hour);

  // Bruit temporel lissé sur des fenêtres de 5 minutes : évite les sauts brusques entre deux ticks.
  const bucket = Math.floor(clock.epochSeconds / 300);
  const fraction = (clock.epochSeconds % 300) / 300;
  const smooth = fraction * fraction * (3 - 2 * fraction);
  const classAdjustment =
    (segment.freeFlowKph >= 50 ? -0.05 : segment.freeFlowKph >= 40 ? -0.02 : segment.freeFlowKph <= 25 ? 0.04 : 0) *
    w.congestion;

  const directions: Array<1 | -1> = segment.oneway ? [1] : [1, -1];
  return directions.map((direction) => {
    const azimuth = direction === 1 ? segment.azimuth : (segment.azimuth + 180) % 360;
    const towardCentre = angleDifference(azimuth, segment.bearingToCentre) <= 90;

    // Matin : les axes vers le centre se chargent ; soir : les axes de sortie se chargent.
    const asymmetry =
      (towardCentre ? 1 : -1) * (0.14 * w.morning - 0.14 * w.evening) * (1 - Math.max(0, relief));

    const corridorId = segment.corridorId || segment.id;
    const sequence = Math.max(0, segment.sequence || 0);
    const noisePosition = sequence / 12;
    const noiseBucket = Math.floor(noisePosition);
    const noiseFraction = noisePosition - noiseBucket;
    const noiseSmooth = noiseFraction * noiseFraction * (3 - 2 * noiseFraction);
    const spatialNoise0 = hashUnit(seed, corridorId, direction, noiseBucket, 'spatial');
    const spatialNoise1 = hashUnit(seed, corridorId, direction, noiseBucket + 1, 'spatial');
    const spatialNoise = spatialNoise0 + (spatialNoise1 - spatialNoise0) * noiseSmooth;
    const varying = (hashUnit(seed, corridorId, direction, 'base') - 0.5) * 0.12;
    const n0 = hashUnit(seed, corridorId, direction, noiseBucket, bucket, 'temporal');
    const n1 = hashUnit(seed, corridorId, direction, noiseBucket, bucket + 1, 'temporal');
    const temporalNoise = (n0 + (n1 - n0) * smooth - 0.5) * 0.08;
    const localFlow = 1 + (spatialNoise - 0.5) * 0.85 * Math.max(0.25, w.congestion);
    const noise = temporalNoise;

    let ratio = scenarioRatio * (1 - asymmetry) * (1 + classAdjustment);
    const hotspotImpact = scenario === 'FLUIDE'
      ? 0.65
      : scenario === 'DENSE'
        ? 0.9
        : 0.25 + 0.75 * w.congestion;
    const localBottleneck = 0.18 + 0.42 * (1 - spatialNoise);
    ratio *= 1 - segment.hotspotInfluence * hotspotImpact * localBottleneck;
    ratio *= localFlow * (1 + varying + noise);
    ratio = clamp(ratio, 0.12, 1);

    const speedKph = Math.round(clamp(segment.freeFlowKph * ratio, 4, segment.freeFlowKph * 1.02) * 10) / 10;
    return { segmentId: segment.id, direction, speedKph, state: classify(speedKph, segment.freeFlowKph, thresholds) };
  });
}

/**
 * Répartit la simulation entre toutes les classes de route tout en gardant les morceaux
 * sélectionnés contigus à l'intérieur d'un même way OSM.
 */
export function selectSegments<T extends {
  id: string;
  freeFlowKph: number;
  corridorId?: string;
  sequence?: number;
  lengthM?: number;
  hotspotInfluence?: number;
}>(
  candidates: T[],
  seed: number,
  maxSegments: number,
): T[] {
  if (maxSegments <= 0) return [];
  const corridors = new Map<string, T[]>();
  for (const candidate of candidates) {
    if (!Number.isFinite(candidate.freeFlowKph) || candidate.freeFlowKph <= 0) continue;
    const corridorId = candidate.corridorId || candidate.id;
    const corridor = corridors.get(corridorId) ?? [];
    corridor.push(candidate);
    corridors.set(corridorId, corridor);
  }

  const roadClasses: T[][][] = [[], [], []];
  for (const segments of corridors.values()) {
    const ordered = segments.slice().sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
    const averageSpeed = segments.reduce((total, segment) => total + segment.freeFlowKph, 0) / segments.length;
    const classIndex = averageSpeed < 30 ? 0 : averageSpeed < 40 ? 1 : 2;
    roadClasses[classIndex].push(ordered);
  }
  for (const roadClass of roadClasses) {
    roadClass.sort((a, b) => {
      const hotspotA = a.reduce((total, segment) => total + (segment.hotspotInfluence ?? 0), 0) / a.length;
      const hotspotB = b.reduce((total, segment) => total + (segment.hotspotInfluence ?? 0), 0) / b.length;
      return hotspotB - hotspotA
        || hashUnit(seed, a[0]?.corridorId ?? a[0]?.id ?? '') - hashUnit(seed, b[0]?.corridorId ?? b[0]?.id ?? '')
        || (a[0]?.id ?? '').localeCompare(b[0]?.id ?? '');
    });
  }

  const selected: T[] = [];
  const selectedIds = new Set<string>();
  const takeFromClass = (roadClass: T[][], budget: number): number => {
    let remaining = budget;
    while (remaining > 0 && roadClass.length > 0) {
      const corridor = roadClass.shift() ?? [];
      const available = corridor.filter((segment) => !selectedIds.has(segment.id));
      if (available.length === 0) continue;
      const count = Math.min(available.length, remaining);
      const start = count === available.length
        ? 0
        : Math.floor(hashUnit(seed, available[0].corridorId ?? available[0].id, 'window') * (available.length - count + 1));
      const chunk = available.slice(start, start + count);
      selected.push(...chunk);
      chunk.forEach((segment) => selectedIds.add(segment.id));
      remaining -= chunk.length;
    }
    return budget - remaining;
  };

  const classQuota = Math.floor(maxSegments / roadClasses.length);
  let filled = 0;
  for (const roadClass of roadClasses) {
    filled += takeFromClass(roadClass, classQuota);
  }
  let remaining = maxSegments - filled;
  while (remaining > 0 && roadClasses.some((roadClass) => roadClass.length > 0)) {
    let progressed = false;
    for (const roadClass of roadClasses) {
      if (remaining === 0) break;
      const taken = takeFromClass(roadClass, 1);
      if (taken > 0) {
        remaining -= taken;
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return selected;
}

/** Nombre de secondes dans une journée, exporté pour les tests. */
export const SECONDS_PER_DAY = DAY;
