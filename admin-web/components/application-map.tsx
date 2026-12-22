'use client';

import {
  GeoJSONSource, GeolocateControl, Map as MapLibreMap, MapMouseEvent, NavigationControl, setWorkerUrl,
} from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { getTrafficLevel, TRAFFIC_OVERLAY } from './traffic-overlay-config';
import { useMapDisplayMode } from '@/lib/map-preferences';

export interface MapPoint {
  lat: number;
  lon: number;
}

export interface MapIncident extends MapPoint {
  id: string;
  status?: string;
}

export interface MapTraffic {
  segmentId: string;
  state: 'FLUIDE' | 'RALENTI' | 'CONGESTIONNE' | 'INCONNU';
  simulated?: boolean;
  meanSpeedKph: number;
  freeFlowKph: number | null;
  validUntil: string;
  geometry:
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'MultiLineString'; coordinates: [number, number][][] };
}

interface Props {
  origin: MapPoint;
  destination: MapPoint | null;
  routeCoordinates: [number, number][];
  incidents: MapIncident[];
  traffic: MapTraffic[];
  onMapPick: (point: MapPoint) => void;
  onPressIncident: (id: string) => void;
}

type FeatureCollection = {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id?: string;
    properties: Record<string, string | number | boolean | null>;
    geometry:
      | { type: 'Point'; coordinates: [number, number] }
      | { type: 'LineString'; coordinates: [number, number][] }
      | { type: 'MultiLineString'; coordinates: [number, number][][] };
  }>;
};

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

function geoJsonSource(map: MapLibreMap, id: string) {
  return map.getSource(id) as GeoJSONSource | undefined;
}

export default function ApplicationMap({ origin, destination, routeCoordinates, incidents, traffic, onMapPick, onPressIncident }: Props) {
  const { mode: mapMode } = useMapDisplayMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const callbacksRef = useRef({ onMapPick, onPressIncident });
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onMapPick, onPressIncident };
  }, [onMapPick, onPressIncident]);

  useEffect(() => {
    if (!containerRef.current) return;
    setWorkerUrl('/maplibre-gl-worker.mjs');
    const is3d = mapMode === '3d';
    const map = new MapLibreMap({
      container: containerRef.current,
      style: is3d
        ? LIBERTY_STYLE
        : process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? LIBERTY_STYLE,
      center: [origin.lon, origin.lat],
      zoom: 14,
      pitch: is3d ? 55 : 0,
      maxPitch: is3d ? 70 : 0,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: false,
      showUserLocation: true,
    }), 'top-right');

    map.once('load', () => {
      if (map.getLayer('building-3d')) {
        map.setLayoutProperty('building-3d', 'visibility', is3d ? 'visible' : 'none');
      }
      map.addSource('traffic-overlay-source', { type: 'geojson', data: EMPTY as never });
      map.addSource('ambotaka-route', { type: 'geojson', data: EMPTY as never });
      map.addSource('ambotaka-incidents', { type: 'geojson', data: EMPTY as never });
      map.addSource('ambotaka-origin', { type: 'geojson', data: EMPTY as never });
      map.addSource('ambotaka-destination', { type: 'geojson', data: EMPTY as never });

      map.addLayer({
        id: 'traffic-casing', type: 'line', source: 'traffic-overlay-source',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': 'rgba(24, 35, 31, 0.68)',
          'line-width': 7,
          'line-opacity': 0.9,
        },
      });
      map.addLayer({
        id: 'traffic-overlay', type: 'line', source: 'traffic-overlay-source',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': [
            'match', ['get', 'level'],
            'BLOCKED', TRAFFIC_OVERLAY.colors.blocked,
            'VERY_SLOW', TRAFFIC_OVERLAY.colors.verySlow,
            'SLOW', TRAFFIC_OVERLAY.colors.slow,
            'FLOWING', TRAFFIC_OVERLAY.colors.flowing,
            TRAFFIC_OVERLAY.colors.unknown,
          ],
          'line-width': 4.5, 'line-opacity': 0.98,
        },
      });
      map.addLayer({
        id: 'ambotaka-route-line', type: 'line', source: 'ambotaka-route',
        paint: { 'line-color': '#138b6a', 'line-width': 6, 'line-opacity': 0.9 },
      });
      map.addLayer({
        id: 'ambotaka-incident-points', type: 'circle', source: 'ambotaka-incidents',
        paint: { 'circle-radius': 8, 'circle-color': '#e84e55', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
      });
      map.addLayer({
        id: 'ambotaka-origin-point', type: 'circle', source: 'ambotaka-origin',
        paint: { 'circle-radius': 8, 'circle-color': '#146b9c', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 },
      });
      map.addLayer({
        id: 'ambotaka-destination-point', type: 'circle', source: 'ambotaka-destination',
        paint: { 'circle-radius': 9, 'circle-color': '#ef684f', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 },
      });

      map.on('click', (event: MapMouseEvent) => {
        const hit = map.queryRenderedFeatures(event.point, { layers: ['ambotaka-incident-points'] })[0];
        if (hit?.properties?.id) {
          callbacksRef.current.onPressIncident(String(hit.properties.id));
          return;
        }
        callbacksRef.current.onMapPick({ lat: event.lngLat.lat, lon: event.lngLat.lng });
      });
      map.on('mouseenter', 'ambotaka-incident-points', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'ambotaka-incident-points', () => { map.getCanvas().style.cursor = ''; });
      setMapReady(true);
    });

    return () => {
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [mapMode, origin.lat, origin.lon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.flyTo({ center: [origin.lon, origin.lat], zoom: 14, pitch: mapMode === '3d' ? 55 : 0, duration: 700 });
  }, [origin.lat, origin.lon, mapMode, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const trafficSeverity = { INCONNU: 0, FLUIDE: 1, RALENTI: 2, CONGESTIONNE: 3 };
    const segmentsById = new Map<string, MapTraffic>();
    for (const segment of traffic) {
      if (Date.parse(segment.validUntil) <= Date.now()) continue;
      const current = segmentsById.get(segment.segmentId);
      if (!current || trafficSeverity[segment.state] > trafficSeverity[current.state]) {
        segmentsById.set(segment.segmentId, segment);
      }
    }
    const trafficData: FeatureCollection = {
      type: 'FeatureCollection',
      features: Array.from(segmentsById.values()).map((segment) => ({
        type: 'Feature',
        id: segment.segmentId,
        properties: {
          state: segment.state,
          speedKph: segment.meanSpeedKph,
          freeFlowKph: segment.freeFlowKph,
          level: getTrafficLevel(segment.meanSpeedKph, segment.freeFlowKph),
        },
        geometry: segment.geometry,
      })),
    };
    geoJsonSource(map, 'traffic-overlay-source')?.setData(trafficData as never);
  }, [traffic, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const routeData: FeatureCollection = {
      type: 'FeatureCollection',
      features: routeCoordinates.length > 1 ? [{
        type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: routeCoordinates },
      }] : [],
    };
    const incidentData: FeatureCollection = {
      type: 'FeatureCollection',
      features: incidents.map((incident) => ({
        type: 'Feature', id: incident.id, properties: { id: incident.id, status: incident.status ?? '' },
        geometry: { type: 'Point', coordinates: [incident.lon, incident.lat] },
      })),
    };
    const originData: FeatureCollection = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [origin.lon, origin.lat] } }],
    };
    const destinationData: FeatureCollection = {
      type: 'FeatureCollection',
      features: destination ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [destination.lon, destination.lat] } }] : [],
    };
    geoJsonSource(map, 'ambotaka-route')?.setData(routeData as never);
    geoJsonSource(map, 'ambotaka-incidents')?.setData(incidentData as never);
    geoJsonSource(map, 'ambotaka-origin')?.setData(originData as never);
    geoJsonSource(map, 'ambotaka-destination')?.setData(destinationData as never);
  }, [destination, incidents, origin, routeCoordinates, mapReady]);

  return <div ref={containerRef} className="application-map" aria-label="Carte interactive des environs" />;
}