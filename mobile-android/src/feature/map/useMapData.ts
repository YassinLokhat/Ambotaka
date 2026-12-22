import { useCallback, useEffect, useState } from "react";
import { api, type Coordinate, type Incident, type TrafficSegment } from "@/src/core/api";
import { getForegroundLocation, requestForegroundLocation } from "@/src/core/location/foregroundLocation";

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };

export function useMapData() {
  const [center, setCenter] = useState(CITY_CENTER);
  const [traffic, setTraffic] = useState<TrafficSegment[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [hasPosition, setHasPosition] = useState(false);
  const [positionAccuracyMeters, setPositionAccuracyMeters] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    setMessage(null);
    try {
      const location = await getForegroundLocation();
      if (!location.granted) {
        setHasPosition(false);
        setMessage("Position indisponible. Autorisez la localisation pour afficher le trafic à proximité.");
        setTraffic([]);
        setIncidents([]);
        return false;
      }

      setCenter(location.coordinate);
      setHasPosition(true);
      setPositionAccuracyMeters(location.accuracyMeters);
      const [trafficResult, incidentResult] = await Promise.allSettled([
        api.getTraffic(location.coordinate),
        api.listIncidents(location.coordinate),
      ]);

      if (trafficResult.status === "fulfilled") {
        const now = Date.now();
        setTraffic(trafficResult.value.segments.filter(
          (segment) => Date.parse(segment.validUntil) > now,
        ));
      } else {
        setTraffic([]);
      }
      if (incidentResult.status === "fulfilled") {
        setIncidents(incidentResult.value.incidents);
      } else {
        setIncidents([]);
      }
      if (trafficResult.status === "rejected" || incidentResult.status === "rejected") {
        setMessage("Certaines données de circulation ne sont pas disponibles.");
      } else if (trafficResult.value.status === "DONNEES_INSUFFISANTES") {
        setMessage("Données de trafic insuffisantes dans cette zone.");
      }
      return true;
    } catch (error) {
      setTraffic([]);
      setIncidents([]);
      setMessage(error instanceof Error ? error.message : "La position est indisponible.");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const recenter = useCallback(async (): Promise<boolean> => {
    try {
      const location = await requestForegroundLocation();
      if (!location.granted) {
        setHasPosition(false);
        setMessage("Position indisponible. Autorisez la localisation pour recentrer la carte.");
        return false;
      }
      setCenter(location.coordinate);
      setHasPosition(true);
      setPositionAccuracyMeters(location.accuracyMeters);
      setMessage(null);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "La position est indisponible.");
      return false;
    }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(task);
  }, [refresh]);

  return { center, traffic, incidents, message, loading, hasPosition, positionAccuracyMeters, refresh, recenter };
}
