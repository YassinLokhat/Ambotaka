import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { AppButton, AppText } from "@/src/core/ui";
import { useTheme } from "@/src/core/theme";
import type { Coordinate, Incident, TrafficSegment } from "@/src/core/api";
import { useMapPreferences } from "@/src/feature/map/map-preferences";

export type MapVariant =
  | "city"
  | "routes"
  | "navigation"
  | "incident"
  | "report"
  | "summary"
  | "segment"
  | "segmentMid"
  | "segmentFull"
  | "reroute"
  | "interrupted"
  | "trafficAlert"
  | "gps"
  | "historyTrip"
  | "reportPick"
  | "reportDenied"
  | "reportApprox";

export type MapProviderProps = {
  variant?: MapVariant;
  height?: number;
  showPin?: boolean;
  center?: Coordinate;
  zoom?: number;
  recenterKey?: number;
  route?: [number, number][];
  routeOptions?: { id: string; coordinates: [number, number][] }[];
  selectedRouteId?: string;
  positionAccuracyMeters?: number | null;
  traffic?: TrafficSegment[];
  incidents?: Incident[];
  onMapPress?: (coordinate: Coordinate) => void;
  onTrafficPress?: (segmentId: string) => void;
  onIncidentPress?: (incidentId: string) => void;
  onRoutePress?: (routeId: string) => void;
};

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };
const MAP_STYLE_OVERRIDE = process.env.EXPO_PUBLIC_MAP_STYLE_URL?.trim();
const MAP_STYLE_LIGHT = "https://tiles.openfreemap.org/styles/liberty";
const MAP_STYLE_DARK = "https://tiles.openfreemap.org/styles/dark";
const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };

type MapMessage =
  | { type: "mapReady" }
  | { type: "mapPress"; lat: number; lon: number }
  | { type: "trafficPress"; segmentId: string }
  | { type: "incidentPress"; incidentId: string }
  | { type: "routePress"; routeId: string }
  | { type: "mapError" };

type MapWebViewHandle = { injectJavaScript: (script: string) => void };

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function buildMapHtml(styleUrl: string, is3d: boolean): string {
  const style = escapeScriptJson(styleUrl);
  const cameraPitch = is3d ? 55 : 0;
  const initialData = escapeScriptJson({
    center: CITY_CENTER,
    zoom: 14,
    recenterKey: 0,
    route: [],
    routeOptions: [],
    selectedRouteId: null,
    positionAccuracyMeters: null,
    traffic: [],
    incidents: [],
    showPin: false,
    palette: {
      trafficFree: "#24865a",
      trafficSlow: "#ed8a24",
      trafficDense: "#d93636",
      trafficUnknown: "#89938f",
      primary: "#138b6a",
      routeAlternative: "#7E8995",
      surface: "#FFFFFF",
      danger: "#e84e55",
      warning: "#ed8a24",
    },
  });

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css">
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; background: #e8efeb; }
    .maplibregl-ctrl-attrib { font-size: 9px; }
  </style>
</head>
<body>
  <div id="map" role="application" aria-label="Carte interactive Ambotaka"></div>
  <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script>
    (function () {
      const post = function (message) {
        window.ReactNativeWebView.postMessage(JSON.stringify(message));
      };
      if (!window.maplibregl) {
        post({ type: 'mapError' });
        return;
      }
      const maplibregl = window.maplibregl;
      const styleUrl = ${style};
      const cameraPitch = ${cameraPitch};
      const initial = ${initialData};
      let ready = false;
      let map;
      let requestedCenter = initial.center;
      let requestedZoom = initial.zoom;
      let requestedRecenterKey = initial.recenterKey;
      let routeViewKey = '';
      const sourceData = function (features) {
        return { type: 'FeatureCollection', features: features };
      };
      const pointFeature = function (point, properties) {
        return {
          type: 'Feature',
          properties: properties || {},
          geometry: { type: 'Point', coordinates: [point.lon, point.lat] }
        };
      };
      const updateMapData = function (data) {
        if (!ready || !map) return;
        const colors = data.palette;
        const trafficBySegment = new Map();
        const trafficSeverity = { INCONNU: 0, FLUIDE: 1, RALENTI: 2, CONGESTIONNE: 3 };
        data.traffic
          .filter(function (segment) {
            return segment.geometry
              && segment.geometry.coordinates
              && segment.geometry.coordinates.length
              && Date.parse(segment.validUntil) > Date.now();
          })
          .forEach(function (segment) {
            const existing = trafficBySegment.get(segment.segmentId);
            if (!existing || trafficSeverity[segment.state] > trafficSeverity[existing.state]) {
              trafficBySegment.set(segment.segmentId, segment);
            }
          });
        const traffic = Array.from(trafficBySegment.values())
          .map(function (segment) {
            return {
              type: 'Feature',
              id: segment.segmentId,
              properties: { segmentId: segment.segmentId, state: segment.state },
              geometry: segment.geometry
            };
          });
        const routes = data.routeOptions.length
          ? data.routeOptions
          : data.route.length > 1
            ? [{ id: 'active', coordinates: data.route }]
            : [];
        const usableRoutes = routes.filter(function (item) {
          return Array.isArray(item.coordinates)
            && item.coordinates.length > 1
            && item.coordinates.every(function (coordinate) {
              return Number.isFinite(coordinate[0])
                && Number.isFinite(coordinate[1])
                && coordinate[0] >= -180
                && coordinate[0] <= 180
                && coordinate[1] >= -90
                && coordinate[1] <= 90;
            });
        });
        const routeFeatures = usableRoutes
          .map(function (item) {
            return {
              type: 'Feature',
              properties: { routeId: item.id, selected: item.id === data.selectedRouteId || (!data.selectedRouteId && item.id === 'active') },
              geometry: { type: 'LineString', coordinates: item.coordinates }
            };
          });
        const routePoints = usableRoutes.length
          ? [
            pointFeature({ lon: usableRoutes[0].coordinates[0][0], lat: usableRoutes[0].coordinates[0][1] }, { kind: 'start' }),
            pointFeature({
              lon: usableRoutes[0].coordinates[usableRoutes[0].coordinates.length - 1][0],
              lat: usableRoutes[0].coordinates[usableRoutes[0].coordinates.length - 1][1]
            }, { kind: 'end' })
          ]
          : [];
        const incidents = data.incidents.map(function (incident) {
          return {
            type: 'Feature',
            id: incident.id,
            properties: { id: incident.id, status: incident.status },
            geometry: { type: 'Point', coordinates: [incident.longitude, incident.latitude] }
          };
        });

        map.getSource('ambotaka-traffic').setData(sourceData(traffic));
        map.getSource('ambotaka-route').setData(sourceData(routeFeatures));
        map.getSource('ambotaka-route-points').setData(sourceData(routePoints));
        map.getSource('ambotaka-incidents').setData(sourceData(incidents));
        map.getSource('ambotaka-position').setData(sourceData(data.showPin ? [pointFeature(data.center)] : []));
        map.setPaintProperty('ambotaka-traffic', 'line-color', [
          'match', ['get', 'state'],
          'CONGESTIONNE', colors.trafficDense,
          'RALENTI', colors.trafficSlow,
          'FLUIDE', colors.trafficFree,
          colors.trafficUnknown
        ]);
        map.setPaintProperty('ambotaka-traffic-casing', 'line-color', colors.surface);
        map.setPaintProperty('ambotaka-route-line', 'line-color', [
          'case', ['get', 'selected'], colors.primary, colors.routeAlternative
        ]);
        map.setPaintProperty('ambotaka-route-line', 'line-width', [
          'case', ['get', 'selected'], 6, 3
        ]);
        map.setPaintProperty('ambotaka-incidents', 'circle-color', [
          'match', ['get', 'status'], 'CONFIRME', colors.danger, colors.warning
        ]);
        map.setPaintProperty('ambotaka-route-points', 'circle-stroke-color', colors.surface);
        map.setPaintProperty('ambotaka-incidents', 'circle-stroke-color', colors.surface);
        map.setPaintProperty('ambotaka-position-marker', 'circle-color', colors.primary);
        map.setPaintProperty('ambotaka-position-marker', 'circle-radius',
          data.positionAccuracyMeters !== null && data.positionAccuracyMeters > 100 ? 12 : 9);

        const nextRouteViewKey = usableRoutes.map(function (item) { return item.id; }).join('|');
        if (usableRoutes.length && nextRouteViewKey !== routeViewKey) {
          const bounds = new maplibregl.LngLatBounds();
          usableRoutes.forEach(function (item) {
            item.coordinates.forEach(function (coordinate) { bounds.extend(coordinate); });
          });
          if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 48, maxZoom: 15, pitch: cameraPitch, duration: 500 });
          routeViewKey = nextRouteViewKey;
          requestedCenter = data.center;
          requestedZoom = data.zoom;
          requestedRecenterKey = data.recenterKey;
        } else if (requestedZoom !== data.zoom
          || requestedCenter.lat !== data.center.lat
          || requestedCenter.lon !== data.center.lon
          || requestedRecenterKey !== data.recenterKey) {
          requestedCenter = data.center;
          requestedZoom = data.zoom;
          requestedRecenterKey = data.recenterKey;
          map.easeTo({ center: [data.center.lon, data.center.lat], zoom: data.zoom, pitch: cameraPitch, duration: 500 });
        }
      };

      try {
        map = new maplibregl.Map({
          container: 'map',
          style: styleUrl,
          center: [initial.center.lon, initial.center.lat],
          zoom: ${is3d ? "Math.max(initial.zoom, 14.5)" : "initial.zoom"},
          pitch: cameraPitch,
          maxPitch: ${is3d ? 70 : 0},
          maxZoom: 19,
          attributionControl: false
        });
        map.addControl(
          new maplibregl.AttributionControl({
            compact: true,
            customAttribution: '© OpenStreetMap contributors · OpenFreeMap'
          }),
          'bottom-right'
        );
        map.once('load', function () {
          map.addSource('ambotaka-traffic', { type: 'geojson', data: ${escapeScriptJson(EMPTY_FEATURE_COLLECTION)} });
          map.addSource('ambotaka-route', { type: 'geojson', data: ${escapeScriptJson(EMPTY_FEATURE_COLLECTION)} });
          map.addSource('ambotaka-route-points', { type: 'geojson', data: ${escapeScriptJson(EMPTY_FEATURE_COLLECTION)} });
          map.addSource('ambotaka-incidents', { type: 'geojson', data: ${escapeScriptJson(EMPTY_FEATURE_COLLECTION)} });
          map.addSource('ambotaka-position', { type: 'geojson', data: ${escapeScriptJson(EMPTY_FEATURE_COLLECTION)} });

          map.addLayer({
            id: 'ambotaka-traffic-casing',
            type: 'line',
            source: 'ambotaka-traffic',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': 'rgba(24, 35, 31, 0.68)', 'line-width': 7, 'line-opacity': 0.9 }
          });
          map.addLayer({
            id: 'ambotaka-traffic',
            type: 'line',
            source: 'ambotaka-traffic',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': [
                'match', ['get', 'state'],
                'CONGESTIONNE', initial.palette.trafficDense,
                'RALENTI', initial.palette.trafficSlow,
                'FLUIDE', initial.palette.trafficFree,
                initial.palette.trafficUnknown
              ],
              'line-width': 4.5,
              'line-opacity': 0.98
            }
          });
          map.addLayer({
            id: 'ambotaka-route-line',
            type: 'line',
            source: 'ambotaka-route',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': ['case', ['get', 'selected'], initial.palette.primary, '#7E8995'],
              'line-width': ['case', ['get', 'selected'], 6, 3],
              'line-opacity': ['case', ['get', 'selected'], 0.98, 0.72]
            }
          });
          map.addLayer({
            id: 'ambotaka-route-points',
            type: 'circle',
            source: 'ambotaka-route-points',
            paint: {
              'circle-radius': 7,
              'circle-color': ['match', ['get', 'kind'], 'start', initial.palette.trafficFree, initial.palette.danger],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2
            }
          });
          map.addLayer({
            id: 'ambotaka-incidents',
            type: 'circle',
            source: 'ambotaka-incidents',
            paint: {
              'circle-radius': 8,
              'circle-color': ['match', ['get', 'status'], 'CONFIRME', initial.palette.danger, initial.palette.warning],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2
            }
          });
          map.addLayer({
            id: 'ambotaka-position-marker',
            type: 'circle',
            source: 'ambotaka-position',
            paint: {
              'circle-radius': 9,
              'circle-color': initial.palette.primary,
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 3
            }
          });

          map.on('click', function (event) {
            const features = map.queryRenderedFeatures(event.point, {
              layers: ['ambotaka-incidents', 'ambotaka-traffic', 'ambotaka-route-line']
            });
            const feature = features[0];
            if (feature && feature.layer.id === 'ambotaka-incidents') {
              post({ type: 'incidentPress', incidentId: feature.properties.id });
            } else if (feature && feature.layer.id === 'ambotaka-traffic') {
              post({ type: 'trafficPress', segmentId: feature.id || feature.properties.segmentId });
            } else if (feature && feature.layer.id === 'ambotaka-route-line') {
              post({ type: 'routePress', routeId: feature.properties.routeId });
            } else {
              post({ type: 'mapPress', lat: event.lngLat.lat, lon: event.lngLat.lng });
            }
          });
          map.on('mouseenter', 'ambotaka-incidents', function () { map.getCanvas().style.cursor = 'pointer'; });
          map.on('mouseleave', 'ambotaka-incidents', function () { map.getCanvas().style.cursor = ''; });

          window.updateMapData = updateMapData;
          ready = true;
          post({ type: 'mapReady' });
        });
        setTimeout(function () {
          if (!ready) post({ type: 'mapError' });
        }, 20000);
      } catch (error) {
        post({ type: 'mapError' });
      }
    }());
  </script>
</body>
</html>`;
}

export function OpenFreeMapMapProvider({
  variant: _variant = "city",
  height,
  showPin = false,
  center = CITY_CENTER,
  zoom = 14,
  recenterKey = 0,
  route = [],
  routeOptions = [],
  selectedRouteId,
  positionAccuracyMeters = null,
  traffic = [],
  incidents = [],
  onMapPress,
  onTrafficPress,
  onIncidentPress,
  onRoutePress,
}: MapProviderProps) {
  const { colors, isDark } = useTheme();
  const { displayMode } = useMapPreferences();
  const webViewRef = useRef<MapWebViewHandle | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [mapReloadKey, setMapReloadKey] = useState(0);
  const mapData = useMemo(
    () => ({
      center,
      zoom,
      recenterKey,
      route,
      routeOptions,
      selectedRouteId: selectedRouteId ?? (routeOptions.length ? routeOptions[0].id : null),
      positionAccuracyMeters,
      traffic,
      incidents,
      showPin,
      palette: {
        trafficFree: colors.trafficFree,
        trafficSlow: colors.trafficSlow,
        trafficDense: colors.trafficDense,
        trafficUnknown: colors.trafficUnknown,
        primary: colors.primary,
        routeAlternative: colors.muted,
        surface: colors.surface,
        danger: colors.danger,
        warning: colors.warning,
      },
    }),
    [center, colors, incidents, positionAccuracyMeters, recenterKey, route, routeOptions, selectedRouteId, showPin, traffic, zoom],
  );
  const is3d = displayMode === "3d";
  const styleUrl = is3d ? MAP_STYLE_LIGHT : MAP_STYLE_OVERRIDE || (isDark ? MAP_STYLE_DARK : MAP_STYLE_LIGHT);
  const html = useMemo(() => buildMapHtml(styleUrl, is3d), [is3d, styleUrl]);

  useEffect(() => {
    if (!mapReady || mapError) return;
    webViewRef.current?.injectJavaScript(
      `window.updateMapData?.(${escapeScriptJson(mapData)}); true;`,
    );
  }, [mapData, mapError, mapReady]);

  const receiveMessage = (event: WebViewMessageEvent) => {
    let message: MapMessage;
    try {
      message = JSON.parse(event.nativeEvent.data) as MapMessage;
    } catch {
      setMapError(true);
      return;
    }

    if (message.type === "mapReady") {
      setMapReady(true);
      setMapError(false);
    } else if (message.type === "mapError") {
      setMapError(true);
    } else if (
      message.type === "mapPress"
      && Number.isFinite(message.lat)
      && Number.isFinite(message.lon)
    ) {
      onMapPress?.({ lat: message.lat, lon: message.lon });
    } else if (message.type === "trafficPress" && message.segmentId) {
      onTrafficPress?.(message.segmentId);
    } else if (message.type === "incidentPress" && message.incidentId) {
      onIncidentPress?.(message.incidentId);
    } else if (message.type === "routePress" && message.routeId) {
      onRoutePress?.(message.routeId);
    }
  };

  return (
    <View
      accessibilityLabel={`Carte interactive OpenFreeMap${mapError ? ", indisponible" : ""}`}
      style={[
        styles.map,
        height ? { height } : styles.fill,
        { backgroundColor: colors.map, borderColor: colors.line },
      ]}
    >
      {mapError ? (
        <View style={styles.message}>
          <AppText variant="title">Carte indisponible</AppText>
          <AppText variant="muted">Vérifiez votre connexion pour charger le fond cartographique.</AppText>
          <AppButton
            variant="outline"
            onPress={() => {
              setMapError(false);
              setMapReady(false);
              setMapReloadKey((value) => value + 1);
            }}
          >
            Réessayer
          </AppButton>
        </View>
      ) : (
        <>
          <WebView
            key={`${mapReloadKey}-${displayMode}`}
            ref={(instance: MapWebViewHandle | null) => {
              webViewRef.current = instance;
            }}
            accessibilityLabel="Carte interactive OpenFreeMap"
            androidLayerType="hardware"
            javaScriptEnabled
            mixedContentMode="never"
            onError={() => setMapError(true)}
            onLoadStart={() => setMapReady(false)}
            onMessage={receiveMessage}
            originWhitelist={["about:blank", "https://*"]}
            setSupportMultipleWindows={false}
            source={{ html }}
            style={styles.webView}
          />
          {!mapReady ? (
            <View pointerEvents="none" style={[styles.loading, { backgroundColor: colors.map }]}>
              <AppText variant="muted">Chargement de la carte…</AppText>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

export type MapProvider = typeof OpenFreeMapMapProvider;

const styles = StyleSheet.create({
  map: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    width: "100%",
  },
  fill: { flex: 1 },
  webView: { backgroundColor: "transparent", flex: 1 },
  loading: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  message: { alignItems: "center", flex: 1, gap: 8, justifyContent: "center", padding: 18 },
});
