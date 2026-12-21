import { useMemo, useState } from "react";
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
  route?: [number, number][];
  traffic?: TrafficSegment[];
  incidents?: Incident[];
  onMapPress?: (coordinate: Coordinate) => void;
};

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };
const tomtomMapKey = process.env.EXPO_PUBLIC_TOMTOM_MAP_KEY?.trim();

type MapMessage = { type: "mapPress"; lat: number; lon: number } | { type: "mapError" };

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function buildMapHtml(input: {
  center: Coordinate;
  zoom: number;
  route: [number, number][];
  traffic: TrafficSegment[];
  incidents: Incident[];
  showPin: boolean;
}): string {
  if (!tomtomMapKey) return "";

  const data = escapeScriptJson(input);
  const tileUrl = `https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=${encodeURIComponent(tomtomMapKey)}`;
  const tileTemplate = escapeScriptJson(tileUrl);
  const tileAttribution = escapeScriptJson("© TomTom");

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <style>html,body,#map{height:100%;width:100%;margin:0;background:#e8efeb} .leaflet-control-attribution{font-size:9px}</style>
</head>
<body>
  <div id="map" role="application" aria-label="Carte interactive Ambotaka"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      const input = ${data};
      const map = L.map('map', { zoomControl: false, attributionControl: true })
        .setView([input.center.lat, input.center.lon], input.zoom);
      L.tileLayer(${tileTemplate}, {
        minZoom: 5,
        maxZoom: 19,
        attribution: ${tileAttribution},
        crossOrigin: true
      }).addTo(map);
      L.control.zoom({ position: 'topright' }).addTo(map);

      const colors = {
        FLUIDE: '#0b9a68',
        RALENTI: '#e49b24',
        CONGESTIONNE: '#d64b55',
        INCONNU: '#8493a3'
      };
      input.traffic.forEach(function (segment) {
        if (!segment.geometry || !segment.geometry.coordinates.length) return;
        L.geoJSON({ type: 'Feature', properties: { state: segment.state }, geometry: segment.geometry }, {
          style: function (feature) {
            return { color: colors[feature.properties.state] || colors.INCONNU, weight: 5, opacity: 0.88 };
          }
        }).addTo(map);
      });

      if (input.route.length > 1) {
        L.polyline(input.route.map(function (point) { return [point[1], point[0]]; }), {
          color: '#236fdb',
          weight: 6,
          opacity: 0.95
        }).addTo(map);
      }

      input.incidents.forEach(function (incident) {
        const color = incident.status === 'CONFIRME' ? '#d64b55' : '#e49b24';
        L.circleMarker([incident.latitude, incident.longitude], {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: color,
          fillOpacity: 1
        }).addTo(map);
      });

      if (input.showPin) {
        L.circleMarker([input.center.lat, input.center.lon], {
          radius: 9,
          color: '#ffffff',
          weight: 3,
          fillColor: '#236fdb',
          fillOpacity: 1
        }).addTo(map);
      }

      map.on('click', function (event) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'mapPress',
          lat: event.latlng.lat,
          lon: event.latlng.lng
        }));
      });
      map.on('tileerror', function () {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapError' }));
      });
    }());
  </script>
</body>
</html>`;
}

export function TomTomMapProvider({
  variant: _variant = "city",
  height,
  showPin = false,
  center = CITY_CENTER,
  zoom = 14,
  route = [],
  traffic = [],
  incidents = [],
  onMapPress,
}: MapProviderProps) {
  const { colors } = useTheme();
  const [mapError, setMapError] = useState(false);
  const mapData = useMemo(
    () => ({ center, zoom, route, traffic, incidents, showPin }),
    [center, incidents, route, showPin, traffic, zoom],
  );
  const html = useMemo(() => buildMapHtml(mapData), [mapData]);
  const mapKey = useMemo(() => JSON.stringify(mapData), [mapData]);

  const receiveMessage = (event: WebViewMessageEvent) => {
    let message: MapMessage;
    try {
      message = JSON.parse(event.nativeEvent.data) as MapMessage;
    } catch {
      setMapError(true);
      return;
    }

    if (message.type === "mapError") {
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
      accessibilityLabel={`Carte réelle TomTom${mapError ? ", indisponible" : ""}`}
      style={[
        styles.map,
        height ? { height } : styles.fill,
        { backgroundColor: colors.map, borderColor: colors.line },
      ]}
    >
      {!tomtomMapKey ? (
        <View style={styles.message}>
          <AppText variant="title">Carte indisponible</AppText>
          <AppText variant="muted">Configurez la clé TomTom Maps pour afficher la carte.</AppText>
        </View>
      ) : mapError ? (
        <View style={styles.message}>
          <AppText variant="title">Carte indisponible</AppText>
          <AppText variant="muted">Vérifiez la connexion et la clé TomTom Maps.</AppText>
        </View>
      ) : (
        <WebView
          key={mapKey}
          accessibilityLabel="Carte interactive TomTom"
          javaScriptEnabled
          mixedContentMode="never"
          onError={() => setMapError(true)}
          onHttpError={(event) => {
            if (event.nativeEvent.statusCode >= 400) setMapError(true);
          }}
          onMessage={receiveMessage}
          originWhitelist={["about:blank", "https://*"]}
          setSupportMultipleWindows={false}
          source={{ html }}
          style={styles.webView}
        />
      )}
    </View>
  );
}

export type MapProvider = typeof TomTomMapProvider;

const styles = StyleSheet.create({
  map: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    width: "100%",
  },
  fill: { flex: 1 },
  webView: { backgroundColor: "transparent", flex: 1 },
  message: { alignItems: "center", flex: 1, gap: 8, justifyContent: "center", padding: 18 },
});
