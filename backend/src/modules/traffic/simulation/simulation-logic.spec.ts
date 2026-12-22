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
  id: 'seg-primary', corridorId: 'way/primary:1', sequence: 0,
  freeFlowKph: 50, oneway: false, lat: -18.9085, lon: 47.5215,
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

  it('est fluide la nuit et ralenti à l’heure de pointe', () => {
    const night = segmentSpeeds(primary, 'REALISTE', weekdayNight, seed, thresholds);
    const rush = segmentSpeeds(primary, 'REALISTE', weekdayRush, seed, thresholds);
    expect(night.every((s) => s.state === 'FLUIDE')).toBe(true);
    expect(rush.some((s) => s.state !== 'FLUIDE')).toBe(true);
    expect(night[0].speedKph).toBeGreaterThan(rush[0].speedKph);
  });

  it('garde des vitesses proches sur les morceaux voisins d’un même axe', () => {
    const adjacent = [0, 1, 2, 3, 4].map((sequence) => segmentSpeeds({
      ...primary,
      id: `seg-${sequence}`,
      sequence,
      lat: primary.lat + sequence * 0.001,
    }, 'REALISTE', weekdayRush, seed, thresholds)[0].speedKph);
    const maximumDifference = Math.max(...adjacent.slice(1).map((speed, index) => Math.abs(speed - adjacent[index])));

    expect(maximumDifference).toBeLessThan(3);
  });

  it('garde des vitesses fluides, ralenties et congestionnées dans une même zone chaude', () => {
    const corridor = Array.from({ length: 180 }, (_, sequence) => ({
      ...primary,
      id: `same-hotspot-${sequence}`,
      corridorId: 'way/same-hotspot',
      sequence,
      oneway: true,
      hotspotInfluence: 0.6,
    }));
    const speeds = corridor.map((segment) =>
      segmentSpeeds(segment, 'REALISTE', weekdayRush, seed, thresholds)[0],
    );
    const states = new Set(speeds.map((speed) => speed.state));
    const maximumDifference = Math.max(
      ...speeds.slice(1).map((speed, index) => Math.abs(speed.speedKph - speeds[index].speedKph)),
    );

    expect(states).toEqual(new Set(['FLUIDE', 'RALENTI', 'CONGESTIONNE']));
    expect(maximumDifference).toBeLessThan(3);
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
    expect(atHotspot).toBeLessThanOrEqual(0.85);
  });

  it('diversifie les états de trafic pour chaque scénario', () => {
    const segments = ANTANANARIVO_HOTSPOTS.flatMap((hotspot, hotspotIndex) =>
      Array.from({ length: 8 }, (_, index) => {
        const lat = hotspot.lat + (index % 4 - 1.5) * 0.004;
        const lon = hotspot.lon + (Math.floor(index / 4) - 0.5) * 0.008;
        return {
          ...primary,
          id: `distribution-${hotspotIndex}-${index}`,
          corridorId: `distribution-way-${hotspotIndex}-${index}`,
          sequence: index,
          freeFlowKph: [15, 25, 35, 50][index % 4],
          lat,
          lon,
          hotspotInfluence: hotspotInfluenceAt(lat, lon),
          oneway: true,
        };
      }),
    );

    for (const scenario of ['REALISTE', 'FLUIDE', 'DENSE', 'HEURE_POINTE'] as const) {
      const states = new Set(
        segments.flatMap((segment) => segmentSpeeds(segment, scenario, weekdayRush, seed, thresholds))
          .map((speed) => speed.state),
      );
      expect(states.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('priorise les corridors proches des zones congestionnées', () => {
    const candidates = Array.from({ length: 100 }, (_, index) => ({
      id: `hotspot-${index}`,
      corridorId: `hotspot-way-${index}`,
      sequence: 0,
      freeFlowKph: 35,
      hotspotInfluence: index < 20 ? 0.8 : 0.05,
    }));
    const selected = selectSegments(candidates, seed, 20);
    expect(selected).toHaveLength(20);
    expect(selected.every((segment) => segment.hotspotInfluence === 0.8)).toBe(true);
  });

  it('peut sélectionner jusqu’à 10 000 tronçons', () => {
    const candidates = Array.from({ length: 10_500 }, (_, index) => ({
      id: `capacity-${index}`,
      corridorId: `capacity-way-${index}`,
      sequence: 0,
      freeFlowKph: [20, 35, 50][index % 3],
      hotspotInfluence: 0,
    }));
    expect(selectSegments(candidates, seed, 10_000)).toHaveLength(10_000);
  });

  it('sélectionne toutes les classes de route de façon reproductible', () => {
    const roadSpeeds = [50, 40, 35, 30, 25, 15] as const;
    const candidates = Array.from({ length: 500 }, (_, i) => {
      const roadIndex = Math.floor(i / 10);
      return {
        id: `s${i}`,
        corridorId: `way/${roadIndex}`,
        sequence: i % 10,
        lengthM: 150,
        freeFlowKph: roadSpeeds[roadIndex % roadSpeeds.length],
      };
    });
    const a = selectSegments(candidates, seed, 120);
    const b = selectSegments(candidates, seed, 120);
    expect(a.length).toBeLessThanOrEqual(120);
    expect(a.length).toBeGreaterThan(0);
    expect(a.map((s) => s.id)).toEqual(b.map((s) => s.id));
    expect(a.some((s) => s.freeFlowKph >= 40)).toBe(true);
    expect(a.some((s) => s.freeFlowKph >= 30 && s.freeFlowKph < 40)).toBe(true);
    expect(a.some((s) => s.freeFlowKph < 30)).toBe(true);
    const sequenceGroups = new Map<string, number[]>();
    for (const segment of a) {
      const sequences = sequenceGroups.get(segment.corridorId) ?? [];
      sequences.push(segment.sequence);
      sequenceGroups.set(segment.corridorId, sequences);
    }
    for (const sequences of sequenceGroups.values()) {
      expect(sequences).toEqual(
        Array.from({ length: sequences.length }, (_, index) => sequences[0] + index),
      );
    }
  });

  it('retient des morceaux consécutifs de chaque axe sélectionné', () => {
    const candidates = Array.from({ length: 40 }, (_, i) => ({
      id: `s${i}`,
      corridorId: `way/${Math.floor(i / 10)}`,
      sequence: i % 10,
      lengthM: 150,
      freeFlowKph: 50,
    }));
    const selected = selectSegments(candidates, seed, 15);
    const sequencesByCorridor = new Map<string, number[]>();
    for (const segment of selected) {
      const values = sequencesByCorridor.get(segment.corridorId) ?? [];
      values.push(segment.sequence);
      sequencesByCorridor.set(segment.corridorId, values);
    }

    for (const sequences of sequencesByCorridor.values()) {
      expect(sequences).toEqual(
        Array.from({ length: sequences.length }, (_, index) => sequences[0] + index),
      );
    }
  });

  it('calcule un cap et un hachage bornés', () => {
    expect(bearingBetween(-18.9, 47.5, -18.9, 47.6)).toBeGreaterThan(80);
    const h = hashUnit(seed, 'segment', 1);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(1);
  });
});
