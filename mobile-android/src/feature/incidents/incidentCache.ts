import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Incident } from "@/src/core/api";

const INCIDENT_CACHE_KEY = "ambotaka.incidents.v1";
const incidentTypes = ["ACCIDENT", "EMBOUTEILLAGE", "ROUTE_BLOQUEE", "TRAVAUX", "DANGER", "AUTRE"];
const incidentStatuses = ["DETECTE", "CONFIRME", "EN_COURS", "RESOLU", "EXPIRE"];

function isIncident(value: unknown): value is Incident {
  if (!value || typeof value !== "object") return false;
  const incident = value as Partial<Incident>;
  return typeof incident.id === "string"
    && incidentTypes.includes(incident.type ?? "")
    && typeof incident.latitude === "number"
    && Number.isFinite(incident.latitude)
    && incident.latitude >= -90
    && incident.latitude <= 90
    && typeof incident.longitude === "number"
    && Number.isFinite(incident.longitude)
    && incident.longitude >= -180
    && incident.longitude <= 180
    && typeof incident.startedAt === "string"
    && typeof incident.updatedAt === "string"
    && typeof incident.expiresAt === "string"
    && incidentStatuses.includes(incident.status ?? "");
}

export async function readCachedIncidents(): Promise<Incident[]> {
  const cached = await AsyncStorage.getItem(INCIDENT_CACHE_KEY);
  if (!cached) return [];
  const parsed: unknown = JSON.parse(cached);
  if (!Array.isArray(parsed) || !parsed.every(isIncident)) {
    throw new Error("Les incidents enregistrés localement sont illisibles.");
  }
  return parsed;
}

export function writeCachedIncidents(incidents: Incident[]): Promise<void> {
  return AsyncStorage.setItem(INCIDENT_CACHE_KEY, JSON.stringify(incidents));
}
