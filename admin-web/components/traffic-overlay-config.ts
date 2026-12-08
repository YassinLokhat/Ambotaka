export const TRAFFIC_OVERLAY = {
  refreshIntervalMs: 60_000,
  blockedRatio: 0.15,
  verySlowRatio: 0.4,
  slowRatio: 0.7,
  colors: {
    blocked: '#171717',
    verySlow: '#d93636',
    slow: '#ed8a24',
    flowing: '#24865a',
    unknown: '#89938f',
  },
} as const;

export type TrafficLevel = 'BLOCKED' | 'VERY_SLOW' | 'SLOW' | 'FLOWING' | 'UNKNOWN';

export function getTrafficLevel(speedKph: number, freeFlowKph: number | null): TrafficLevel {
  if (!Number.isFinite(speedKph) || speedKph < 0 || !freeFlowKph || freeFlowKph <= 0) return 'UNKNOWN';

  const ratio = speedKph / freeFlowKph;
  if (ratio <= TRAFFIC_OVERLAY.blockedRatio) return 'BLOCKED';
  if (ratio <= TRAFFIC_OVERLAY.verySlowRatio) return 'VERY_SLOW';
  if (ratio <= TRAFFIC_OVERLAY.slowRatio) return 'SLOW';
  return 'FLOWING';
}
