import { useCallback, useEffect, useState } from "react";
import { api, type Coordinate, type Incident, type TrafficSegment } from "@/src/core/api";
import { getForegroundLocation } from "@/src/core/location/foregroundLocation";

const CITY_CENTER: Coordinate = { lat: -18.8792, lon: 47.5079 };

export function useMapData() {
  const [center, setCenter] = useState(CITY_CENTER);
  const [traffic, setTraffic] = useState<TrafficSegment[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [hasPosition, setHasPosition] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const location = await getForegroundLocation();
      if (!location.granted) {
        setHasPosition(false);
        setMessage("Position indisponible. Autorisez la localisation pour afficher le trafic à proximité.");
        setTraffic([]);
        setIncidents([]);
        return;
      }

      setCenter(location.coordinate);
      setHasPosition(true);
      const [trafficResult, incidentResult] = await Promise.allSettled([
        api.getTraffic(location.coordinate),
        api.listIncidents(location.coordinate),
      ]);

      if (trafficResult.status === "fulfilled") {
        setTraffic(trafficResult.value.segments);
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
    } catch (error) {
      setTraffic([]);
      setIncidents([]);
      setMessage(error instanceof Error ? error.message : "La position est indisponible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(task);
  }, [refresh]);

  return { center, traffic, incidents, message, loading, hasPosition, refresh };
}
