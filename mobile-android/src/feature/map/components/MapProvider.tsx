import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { AppText } from "@/src/core/ui";
import { useTheme } from "@/src/core/theme";
import type { Coordinate, Incident, TrafficSegment } from "@/src/core/api";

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
  traffic?: TrafficSegment[];
  incidents?: Incident[];
  onMapPress?: (coordinate: Coordinate) => void;
};

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };
const MAP_STYLE_URL = process.env.EXPO_PUBLIC_MAP_STYLE_URL?.trim()
  || "https://tiles.openfreemap.org/styles/positron";
const EMPTY_FEATURE_COLLECTION = { type: "FeatureCollection", features: [] };

type MapMessage =
  | { type: "mapReady" }
  | { type: "mapPress"; lat: number; lon: number }
  | { type: "mapError" };

type MapWebViewHandle = { injectJavaScript: (script: string) => void };

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function buildMapHtml(styleUrl: string): string {
  const style = escapeScriptJson(styleUrl);
  const initialData = escapeScriptJson({
    center: CITY_CENTER,
    zoom: 14,
    recenterKey: 0,
    route: [],
    traffic: [],
    incidents: [],
    showPin: false,
    palette: {
      trafficFree: "#24865a",
      trafficSlow: "#ed8a24",
      trafficDense: "#d93636",
      trafficUnknown: "#89938f",
      primary: "#138b6a",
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
      const initial = ${initialData};
      let ready = false;
      let map;
      let requestedCenter = initial.center;
      let requestedZoom = initial.zoom;
      let requestedRecenterKey = initial.recenterKey;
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
        const traffic = data.traffic
          .filter(function (segment) {
            return segment.geometry
              && segment.geometry.coordinates
              && segment.geometry.coordinates.length
              && Date.parse(segment.validUntil) > Date.now();
          })
          .map(function (segment) {
            return {
              type: 'Feature',
              id: segment.segmentId,
              properties: { state: segment.state },
              geometry: segment.geometry
            };
          });
        const route = data.route.length > 1
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: data.route } }]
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
        map.getSource('ambotaka-route').setData(sourceData(route));
        map.getSource('ambotaka-incidents').setData(sourceData(incidents));
        map.getSource('ambotaka-position').setData(sourceData(data.showPin ? [pointFeature(data.center)] : []));
        map.setPaintProperty('ambotaka-traffic', 'line-color', [
          'match', ['get', 'state'],
          'CONGESTIONNE', colors.trafficDense,
          'RALENTI', colors.trafficSlow,
          'FLUIDE', colors.trafficFree,
          colors.trafficUnknown
        ]);
        map.setPaintProperty('ambotaka-route-line', 'line-color', colors.primary);
        map.setPaintProperty('ambotaka-incidents', 'circle-color', [
          'match', ['get', 'status'], 'CONFIRME', colors.danger, colors.warning
        ]);
        map.setPaintProperty('ambotaka-position-marker', 'circle-color', colors.primary);

        if (requestedZoom !== data.zoom
          || requestedCenter.lat !== data.center.lat
          || requestedCenter.lon !== data.center.lon
          || requestedRecenterKey !== data.recenterKey) {
          requestedCenter = data.center;
          requestedZoom = data.zoom;
          requestedRecenterKey = data.recenterKey;
          map.easeTo({ center: [data.center.lon, data.center.lat], zoom: data.zoom, duration: 500 });
        }
      };

      try {
        map = new maplibregl.Map({
          container: 'map',
          style: styleUrl,
          center: [initial.center.lon, initial.center.lat],
          zoom: initial.zoom,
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
            paint: { 'line-color': initial.palette.primary, 'line-width': 6, 'line-opacity': 0.95 }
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
            post({ type: 'mapPress', lat: event.lngLat.lat, lon: event.lngLat.lng });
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
  traffic = [],
  incidents = [],
  onMapPress,
}: MapProviderProps) {
  const { colors } = useTheme();
  const webViewRef = useRef<MapWebViewHandle | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const mapData = useMemo(
    () => ({
      center,
      zoom,
      recenterKey,
      route,
      traffic,
      incidents,
      showPin,
      palette: {
        trafficFree: colors.trafficFree,
        trafficSlow: colors.trafficSlow,
        trafficDense: colors.trafficDense,
        trafficUnknown: colors.trafficUnknown,
        primary: colors.primary,
        danger: colors.danger,
        warning: colors.warning,
      },
    }),
    [center, colors, incidents, recenterKey, route, showPin, traffic, zoom],
  );
  const html = useMemo(() => buildMapHtml(MAP_STYLE_URL), []);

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
        </View>
      ) : (
        <>
          <WebView
            ref={(instance: MapWebViewHandle | null) => {
              webViewRef.current = instance;
            }}
            accessibilityLabel="Carte interactive OpenFreeMap"
            androidLayerType="hardware"
            javaScriptEnabled
            mixedContentMode="never"
            onError={() => setMapError(true)}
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
