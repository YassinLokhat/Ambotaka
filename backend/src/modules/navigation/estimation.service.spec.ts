import { EstimationService } from './estimation.service';
import { RouteResult } from './providers/types';

describe('EstimationService', () => {
  it('ajoute au temps de référence le retard des tronçons simulés traversés', async () => {
    const simulatedRow = {
      segment_id: 'segment-1',
      direction: 1,
      mean_speed_kph: 12,
      confidence: 0.2,
      simulated: true,
      state: 'CONGESTIONNE' as const,
      free_flow_kph: 50,
      seg_len: 1200,
      seg_az: 90,
      route_az: 90,
    };
    const db = {
      query: jest.fn(async (sql: string) => ({
        rows: sql.includes('historical_profiles') ? [] : [simulatedRow],
      })),
    };
    const params = {
      get: async () => ({
        'profiles.utcOffsetMinutes': 180,
        'profiles.enabled': 0,
        'profiles.minSamples': 10,
        'profiles.minConfidence': 0.7,
        'reco.minTrafficConfidence': 0.6,
      }),
    };
    const route: RouteResult = {
      id: 'route-1',
      distanceMeters: 5200,
      durationSeconds: 420,
      geometry: {
        type: 'LineString',
        coordinates: [[47.52, -18.91], [47.53, -18.90]],
      },
      steps: [],
    };

    const estimation = await new EstimationService(db as never, params as never).estimate(route);

    expect(estimation.trafficDataMode).toBe('SIMULE');
    expect(estimation.simulatedCoverage).toBeCloseTo(1200 / 5200);
    expect(estimation.simulatedDelaySeconds).toBeGreaterThan(60);
    expect(estimation.estimatedDurationSeconds).toBeGreaterThan(route.durationSeconds + 60);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('(simulated = true OR (confidence >= $2 AND sample_count >= 5))'),
      expect.any(Array),
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('ST_LineInterpolatePoint(s.geom, 0.5)::geography'),
      expect.any(Array),
    );
  });
});
