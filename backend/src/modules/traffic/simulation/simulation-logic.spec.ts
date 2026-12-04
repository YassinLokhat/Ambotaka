import {
  ANTANANARIVO_HOTSPOTS, bearingBetween, diurnalRatio, hashUnit, hotspotInfluenceAt,
  segmentSpeeds, selectSegments, SimSegment, simulationClock,
} from './simulation-logic';

const thresholds = { 'traffic.fluidRatio': 0.7, 'traffic.slowRatio': 0.4 };
const seed = 424242;
const weekdayNoon = { hour: 12, dayOfWeek: 2, epochSeconds: 1_764_600_000 };
const weekdayRush = { hour: 18, dayOfWeek: 2, epochSeconds: 1_764_600_000 };
const weekdayNight = { hour: 3, dayOfWeek: 2, epochSeconds: 1_764_600_000 };

const primary: SimSegment = {
  id: 'seg-primary', freeFlowKph: 50, oneway: false, lat: -18.9085, lon: 47.5215,
  azimuth: 90, bearingToCentre: 90, hotspotInfluence: 0.2, lengthM: 120,
};

describe('simulation-logic', () => {
  it('applique le fuseau UTC+3 d’Antananarivo', () => {
    expect(simulationClock(new Date('2026-12-01T09:00:00Z')).hour).toBe(12);
    expect(simulationClock(new Date('2026-12-01T21:30:00Z')).hour).toBe(0.5);
  });

  it('a une courbe horaire réaliste (nuit fluide, pointe du soir chargée)', () => {
    expect(diurnalRatio(3)).toBeGreaterThan(0.9);
    expect(diurnalRatio(18)).toBeLessThan(0.45);
    expect(diurnalRatio(7.5)).toBeLessThan(diurnalRatio(12));
  });

  it('produit des vitesses déterministes pour une même graine', () => {
    const a = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds);
    const b = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds);
    expect(a).toEqual(b);
    expect(segmentSpeeds(primary, 'REALISTE', weekdayRush, seed + 1, thresholds)).not.toEqual(a);
  });

  it('ne produit qu’un sens sur une route à sens unique', () => {
    const oneway = { ...primary, oneway: true };
    expect(segmentSpeeds(oneway, 'REALISTE', weekdayNoon, seed, thresholds)).toHaveLength(1);
    expect(segmentSpeeds(primary, 'REALISTE', weekdayNoon, seed, thresholds)).toHaveLength(2);
  });

  it('est fluide la nuit et congestionné à l’heure de pointe', () => {
    const night = segmentSpeeds(primary, 'REALISTE', weekdayNight, seed, thresholds);
    const rush = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds);
    expect(night.every((s) => s.state === 'FLUIDE')).toBe(true);
    expect(rush.some((s) => s.state === 'CONGESTIONNE')).toBe(true);
    expect(night[0].speedKph).toBeGreaterThan(rush[0].speedKph);
  });

  it('charge les axes vers le centre le matin et les axes de sortie le soir', () => {
    const morning = { hour: 7.5, dayOfWeek: 2, epochSeconds: 1_764_600_000 };
    const toward = segmentSpeeds(primary, 'REALISTE', morning, seed, thresholds).find((s) => s.direction === 1)!;
    const away = segmentSpeeds(primary, 'REALISTE', morning, seed, thresholds).find((s) => s.direction === -1)!;
    expect(toward.speedKph).toBeLessThan(away.speedKph);

    const eveningToward = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds).find((s) => s.direction === 1)!;
    const eveningAway = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds).find((s) => s.direction === -1)!;
    expect(eveningAway.speedKph).toBeLessThan(eveningToward.speedKph);
  });

  it('concentre la congestion sur les points connus', () => {
    const centre = ANTANANARIVO_HOTSPOTS[0];
    const atHotspot = hotspotInfluenceAt(centre.lat, centre.lon);
    const farAway = hotspotInfluenceAt(centre.lat + 0.05, centre.lon + 0.05);
    expect(atHotspot).toBeGreaterThan(farAway);
    expect(atHotspot).toBeLessThanOrEqual(0.6);
  });

  it('sélectionne un nombre fixe de tronçons, de façon reproductible et stratifiée', () => {
    const candidates = Array.from({ length: 500 }, (_, i) => ({
      id: 's' + i,
      freeFlowKph: i % 3 === 0 ? 50 : i % 3 === 1 ? 35 : 20,
    }));
    const a = selectSegments(candidates, seed, 120);
    const b = selectSegments(candidates, seed, 120);
    expect(a).toHaveLength(120);
    expect(a.map((s) => s.id)).toEqual(b.map((s) => s.id));
    expect(a.some((s) => s.freeFlowKph >= 40)).toBe(true);
    expect(a.some((s) => s.freeFlowKph < 30)).toBe(true);
  });

  it('calcule un cap et un hachage bornés', () => {
    expect(bearingBetween(-18.9, 47.5, -18.9, 47.6)).toBeGreaterThan(80);
    const h = hashUnit(seed, 'segment', 1);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(1);
  });
});
