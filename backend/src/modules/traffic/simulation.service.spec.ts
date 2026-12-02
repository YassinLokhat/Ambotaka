import { PARAM_DEFAULTS } from '../../shared/parameters/parameters.service';
import { SimulationService, deterministicNoise, previewStateAt } from './simulation.service';

describe('SimulationService', () => {
  const segmentId = '00000000-0000-0000-0000-000000000001';
  let service: SimulationService;
  let db: { pool: { connect: jest.Mock }; query: jest.Mock };
  let params: { get: jest.Mock };
  let lockClient: { query: jest.Mock; release: jest.Mock };
  let queries: { sql: string; values?: unknown[] }[];
  let routeSegments: { id: string; name: string; geometry: object; length_m: number; free_flow_kph: number }[];

  beforeEach(() => {
    queries = [];
    routeSegments = [{
      id: segmentId,
      name: 'Rue de démonstration',
      geometry: { type: 'LineString', coordinates: [[47.52, -18.92], [47.521, -18.919]] },
      length_m: 100,
      free_flow_kph: 50,
    }];
    lockClient = {
      query: jest.fn().mockResolvedValue({ rows: [{ acquired: true }] }),
      release: jest.fn(),
    };
    db = {
      pool: { connect: jest.fn().mockResolvedValue(lockClient) },
      query: jest.fn().mockImplementation((sql: string, values?: unknown[]) => {
        queries.push({ sql, values });
        if (sql.includes('INSERT INTO simulation_runs')) return Promise.resolve({ rows: [{ id: 'run-1' }] });
        if (sql.includes('SELECT scenario, seed FROM simulation_runs')) {
          return Promise.resolve({ rows: [{ scenario: 'demo_recommandation', seed: 42 }] });
        }
        if (sql.includes('FROM road_segments')) {
          return Promise.resolve({ rows: [{ id: segmentId, lat: -18.88, free_flow_kph: 50 }] });
        }
        if (sql.includes('WITH route AS')) {
          return Promise.resolve({ rows: routeSegments });
        }
        if (sql.includes('SELECT * FROM simulation_runs')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [], rowCount: 1 });
      }),
    };
    params = {
      get: jest.fn().mockResolvedValue({
        ...PARAM_DEFAULTS,
        'simulation.enabled': 1,
        'simulation.allowProduction': 1,
        'simulation.maxSegments': 10,
      }),
    };
    service = new SimulationService(db as never, params as never, { get: () => 'test' } as never);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('writes simulation rows with the unique key defined by the migration', async () => {
    await service.start('demo_recommandation', 42, 'operator');
    const insert = queries.find(({ sql }) => sql.includes('INSERT INTO traffic_statistics'));

    expect(insert?.sql).toContain('ON CONFLICT (segment_id,direction,window_start,simulated)');
    expect(insert?.sql).toContain('FROM unnest($1::uuid[]');
    expect(insert?.values?.[0]).toEqual([segmentId]);
    expect(insert?.values?.[8]).toEqual(['RALENTI']);
    expect(queries.filter(({ sql }) => sql.includes('INSERT INTO traffic_statistics'))).toHaveLength(1);
  });

  it('uses deterministic noise for the same segment, window, and seed', () => {
    const first = deterministicNoise(segmentId, '2026-12-01T12:00:00.000Z', 42);
    expect(deterministicNoise(segmentId, '2026-12-01T12:00:00.000Z', 42)).toBe(first);
    expect(deterministicNoise(segmentId, '2026-12-01T12:00:00.000Z', 43)).not.toBe(first);
  });

  it('refuses to start when simulation is disabled', async () => {
    params.get.mockResolvedValue({ ...PARAM_DEFAULTS, 'simulation.enabled': 0 });

    await expect(service.start('calme', 1)).rejects.toMatchObject({ response: { code: 'SIMULATION_DISABLED' } });
    expect(db.pool.connect).not.toHaveBeenCalled();
  });

  it('requires explicit production authorization', async () => {
    params.get.mockResolvedValue({ ...PARAM_DEFAULTS, 'simulation.enabled': 1 });
    service = new SimulationService(db as never, params as never, { get: () => 'production' } as never);

    await expect(service.start('calme', 1)).rejects.toMatchObject({
      response: { code: 'SIMULATION_PRODUCTION_NOT_ALLOWED' },
    });
    expect(db.pool.connect).not.toHaveBeenCalled();
  });

  it('stops the active run, removes synthetic traffic, and releases its database lock', async () => {
    await service.start('calme', 7);
    await service.stop();

    expect(queries.some(({ sql }) => sql.includes("status='STOPPED'"))).toBe(true);
    expect(queries.some(({ sql }) => sql.includes('DELETE FROM traffic_statistics WHERE simulated=true'))).toBe(true);
    expect(lockClient.query).toHaveBeenCalledWith('SELECT pg_advisory_unlock($1)', [261130]);
    expect(lockClient.release).toHaveBeenCalled();
  });

  it('previews route traffic without persisting synthetic measurements', async () => {
    const result = await service.previewRoutes([{
      id: 'route-1',
      distanceMeters: 1000,
      durationSeconds: 300,
      coordinates: [{ lon: 47.52, lat: -18.92 }, { lon: 47.53, lat: -18.91 }],
    }]);

    expect(result.mode).toBe('SIMULATION');
    expect(result.routes[0]).toMatchObject({
      routeId: 'route-1', simulated: true, matchedSegments: 1, coveragePercent: 10,
    });
    expect(result.routes[0].segments[0]).toMatchObject({ simulated: true, source: 'SIMULATION' });
    expect(queries.some(({ sql }) => sql.includes('INSERT INTO traffic_statistics'))).toBe(false);
  });

  it('distributes all traffic states along routes with enough matched segments', async () => {
    routeSegments = Array.from({ length: 12 }, (_, index) => ({
      id: `00000000-0000-0000-0000-${String(index + 1).padStart(12, '0')}`,
      name: 'Rue de démonstration',
      geometry: { type: 'LineString', coordinates: [[47.52, -18.92], [47.521, -18.919]] },
      length_m: 100,
      free_flow_kph: 50,
    }));

    const result = await service.previewRoutes([{
      id: 'tomtom-0',
      distanceMeters: 1200,
      durationSeconds: 300,
      coordinates: [{ lon: 47.52, lat: -18.92 }, { lon: 47.53, lat: -18.91 }],
    }]);

    expect(result.routes[0].stateCounts).toEqual({
      CONGESTIONNE: 4,
      RALENTI: 4,
      FLUIDE: 4,
    });
    expect(new Set(result.routes[0].segments.map((segment) => segment.state)).size).toBe(3);
    expect(previewStateAt(1, 'tomtom-0')).not.toBe(previewStateAt(0, 'tomtom-0'));
  });

  it('refuses route previews when the feature flag is disabled', async () => {
    params.get.mockResolvedValue({
      ...PARAM_DEFAULTS,
      'simulation.routePreviewEnabled': 0,
    });

    await expect(service.previewRoutes([{
      id: 'route-1',
      distanceMeters: 1000,
      durationSeconds: 300,
      coordinates: [{ lon: 47.52, lat: -18.92 }, { lon: 47.53, lat: -18.91 }],
    }])).rejects.toMatchObject({
      response: { code: 'SIMULATION_ROUTE_PREVIEW_DISABLED' },
    });
    expect(db.query).not.toHaveBeenCalled();
  });
});
