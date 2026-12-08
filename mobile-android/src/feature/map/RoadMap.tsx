import { Camera, CircleLayer, LineLayer, MapView, ShapeSource, UserLocation } from '@maplibre/maplibre-react-native';
import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_CENTER } from '../../core/config';
import { Incident, RouteOption, TrafficSegment } from '../../core/api';
import { radii, typography, spacing, useThemeStyles, useThemeTokens, type ThemeTokens } from '../../core/theme';

interface Props {
  user?: { lat: number; lon: number } | null;
  destination?: { lat: number; lon: number } | null;
  routes: RouteOption[];
  selectedId: string | null;
  /** Mode navigation : la caméra suit cette position au lieu de cadrer l'itinéraire. */
  follow?: { lat: number; lon: number } | null;
  incidents?: Incident[];
  traffic?: TrafficSegment[];
  onPressIncident?: (id: string) => void;
  onPressTraffic?: (segmentId: string) => void;
  onPressMap: (p: { lat: number; lon: number }) => void;
}

/** Adaptateur cartographique (spec §5.1.1) : l'écran ne dépend que de ces props, pas de MapLibre. */
export function RoadMap({ user, destination, routes, selectedId, onPressMap, follow, incidents = [], onPressIncident, onPressTraffic, traffic = [] }: Props) {
  const theme = useThemeTokens();
  const s = useThemeStyles(createStyles);
  const camera = useRef<any>(null);
  const zoom = useRef(12);
  const selected = routes.find((r) => r.id === selectedId);

  useEffect(() => {
    if (!follow) return;
    zoom.current = 16.5;
    camera.current?.setCamera({ centerCoordinate: [follow.lon, follow.lat], zoomLevel: 16.5, animationDuration: 800 });
  }, [follow]);

  useEffect(() => {
    const focus = user ?? destination;
    if (follow || selected || !focus) return;
    zoom.current = 14;
    camera.current?.setCamera({ centerCoordinate: [focus.lon, focus.lat], zoomLevel: 14, animationDuration: 500 });
  }, [follow, selected, user?.lat, user?.lon, destination?.lat, destination?.lon]);

  useEffect(() => {
    if (follow || !selected || selected.geometry.coordinates.length < 2) return;
    const lons = selected.geometry.coordinates.map((c) => c[0]);
    const lats = selected.geometry.coordinates.map((c) => c[1]);
    camera.current?.fitBounds([Math.max(...lons), Math.max(...lats)], [Math.min(...lons), Math.min(...lats)], [80, 40, 340, 40], 600);
  }, [selected, follow]);

  const alts = useMemo(
    () => ({ type: 'FeatureCollection' as const,
      features: routes.filter((r) => r.id !== selectedId).map((r) => ({ type: 'Feature' as const, properties: {}, geometry: r.geometry })) }),
    [routes, selectedId],
  );
  const main = useMemo(
    () => ({ type: 'FeatureCollection' as const,
      features: selected ? [{ type: 'Feature' as const, properties: {}, geometry: selected.geometry }] : [] }),
    [selected],
  );
  const incidentShape = useMemo(
    () => ({ type: 'FeatureCollection' as const,
      features: incidents.map((i) => ({ type: 'Feature' as const, properties: { id: i.id, status: i.status },
        geometry: { type: 'Point' as const, coordinates: [i.longitude, i.latitude] } })) }),
    [incidents],
  );
  const trafficShape = useMemo(
    () => ({ type: 'FeatureCollection' as const,
      features: traffic.map((t) => ({
        type: 'Feature' as const,
        properties: {
          segmentId: t.segmentId,
          state: t.state,
          ratio: t.freeFlowKph && t.freeFlowKph > 0 ? t.meanSpeedKph / t.freeFlowKph : -1,
        },
        geometry: t.geometry,
      })) }),
    [traffic],
  );
  const dest = useMemo(
    () => ({ type: 'FeatureCollection' as const,
      features: destination ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [destination.lon, destination.lat] } }] : [] }),
    [destination],
  );

  return (
    <View style={s.root}>
      <MapView
        style={StyleSheet.absoluteFill}
        mapStyle={theme.mapStyleUrl}
        onRegionDidChange={(event: any) => {
          const currentZoom = event?.properties?.zoomLevel;
          if (typeof currentZoom === 'number' && Number.isFinite(currentZoom)) zoom.current = currentZoom;
        }}
        onPress={(e: any) => {
          if (e?.features?.length || !e?.geometry?.coordinates) return;
          const [lon, lat] = e.geometry.coordinates;
          onPressMap({ lat, lon });
        }}
      >
      <Camera
        ref={camera}
        defaultSettings={{ centerCoordinate: [(user ?? DEFAULT_CENTER).lon, (user ?? DEFAULT_CENTER).lat], zoomLevel: 12 }}
      />
      {user ? <UserLocation visible /> : null}
      <ShapeSource
        id="traffic"
        shape={trafficShape}
        onPress={(e: any) => {
          const id = e?.features?.[0]?.properties?.segmentId;
          if (id) onPressTraffic?.(String(id));
        }}
      >
        <LineLayer id="traffic-casing" style={{
          lineColor: theme.roadCasing, lineWidth: 7, lineOpacity: 0.45, lineCap: 'round', lineJoin: 'round',
        }} />
        <LineLayer id="traffic-overlay" style={{
          lineWidth: 4.5, lineOpacity: 0.98, lineCap: 'round', lineJoin: 'round',
          lineColor: [
            'case',
            ['<', ['get', 'ratio'], 0], theme.trafficUnknown,
            ['<=', ['get', 'ratio'], 0.15], theme.trafficBlocked,
            ['<=', ['get', 'ratio'], 0.4], theme.trafficDense,
            ['<=', ['get', 'ratio'], 0.7], theme.trafficSlow,
            theme.trafficFluid,
          ],
        }} />
      </ShapeSource>
      <ShapeSource id="alts" shape={alts}>
        <LineLayer id="alts-line" style={{ lineColor: theme.routeAlt, lineWidth: 5, lineOpacity: 0.8 }} />
      </ShapeSource>
      <ShapeSource id="main" shape={main}>
        <LineLayer id="main-casing" style={{ lineColor: theme.roadCasing, lineWidth: 10, lineOpacity: 0.5 }} />
        <LineLayer id="main-line" style={{ lineColor: theme.route, lineWidth: 6 }} />
      </ShapeSource>
      <ShapeSource
        id="incidents" shape={incidentShape}
        onPress={(e: any) => { const id = e?.features?.[0]?.properties?.id; if (id) onPressIncident?.(id); }}
      >
        <CircleLayer id="incidents-halo" style={{ circleRadius: 16, circleColor: theme.danger, circleOpacity: 0.25 }} />
        <CircleLayer id="incidents-dot" style={{
          circleRadius: 8, circleStrokeColor: '#fff', circleStrokeWidth: 2,
          circleColor: ['case', ['==', ['get', 'status'], 'CONFIRME'], theme.danger, theme.warning],
        }} />
      </ShapeSource>
      <ShapeSource id="dest" shape={dest}>
        <CircleLayer id="dest-dot" style={{ circleRadius: 9, circleColor: theme.danger, circleStrokeColor: '#fff', circleStrokeWidth: 3 }} />
      </ShapeSource>
      </MapView>
      <View pointerEvents="box-none" style={s.controls}>
        <Pressable accessibilityLabel="Zoom avant" style={s.control} onPress={() => {
          zoom.current = Math.min(19, zoom.current + 1);
          camera.current?.zoomTo(zoom.current, 250);
        }}>
          <Text style={s.controlText}>＋</Text>
        </Pressable>
        <Pressable accessibilityLabel="Recentrer la carte" style={s.control} onPress={() => {
          const point = user ?? DEFAULT_CENTER;
          zoom.current = 14;
          camera.current?.setCamera({ centerCoordinate: [point.lon, point.lat], zoomLevel: 14, animationDuration: 400 });
        }}>
          <Text style={s.controlText}>◎</Text>
        </Pressable>
        <Pressable accessibilityLabel="Zoom arrière" style={s.control} onPress={() => {
          zoom.current = Math.max(2, zoom.current - 1);
          camera.current?.zoomTo(zoom.current, 250);
        }}>
          <Text style={s.controlText}>−</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeTokens) => StyleSheet.create({
  root: { flex: 1 },
  controls: { position: 'absolute', top: 205, right: 12, gap: spacing.sm, alignItems: 'center' },
  control: { width: 46, height: 46, borderRadius: radii.md, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  controlText: { color: theme.navy, fontSize: typography.sizes.titleLarge, fontWeight: '700' },
});
