import { useEffect, useState } from 'react';
import { api, TrafficDataMode, TrafficSegment } from '../../core/api';
import { DEFAULT_CENTER } from '../../core/config';

/** Trafic autour d'un point ; `status` et `dataMode` explicite l'absence de données et la provenance (jamais « fluide » par défaut). */
export function useTraffic(center: { lat: number; lon: number } | null) {
  const [segments, setSegments] = useState<TrafficSegment[]>([]);
  const [status, setStatus] = useState<'LOADING' | 'OK' | 'DONNEES_INSUFFISANTES' | 'ERREUR'>('LOADING');
  const [dataMode, setDataMode] = useState<TrafficDataMode>('AUCUNE');
  const lat = center ? Math.round(center.lat * 100) / 100 : DEFAULT_CENTER.lat;
  const lon = center ? Math.round(center.lon * 100) / 100 : DEFAULT_CENTER.lon;

  useEffect(() => {
    if (lat === null || lon === null) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await api.getTraffic(lat, lon, 12_000);
        if (alive) { setSegments(r.segments); setStatus(r.status); setDataMode(r.dataMode ?? 'AUCUNE'); }
      } catch { if (alive) setStatus('ERREUR'); }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [lat, lon]);

  return { segments, status, dataMode };
}
