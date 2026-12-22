import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Place } from "@/src/core/api";

const RECENT_DESTINATIONS_KEY = "ambotaka.recent-destinations.v1";
const MAX_RECENT_DESTINATIONS = 5;

function isPlace(value: unknown): value is Place {
  if (!value || typeof value !== "object") return false;
  const place = value as Partial<Place>;
  return typeof place.id === "string"
    && typeof place.name === "string"
    && typeof place.address === "string"
    && typeof place.lat === "number"
    && Number.isFinite(place.lat)
    && place.lat >= -90
    && place.lat <= 90
    && typeof place.lon === "number"
    && Number.isFinite(place.lon)
    && place.lon >= -180
    && place.lon <= 180;
}

export async function listRecentDestinations(): Promise<Place[]> {
  const stored = await AsyncStorage.getItem(RECENT_DESTINATIONS_KEY);
  if (stored === null) return [];
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every(isPlace)) {
    throw new Error("Les destinations récentes enregistrées sont illisibles.");
  }
  return parsed.slice(0, MAX_RECENT_DESTINATIONS);
}

export async function rememberDestination(place: Place): Promise<void> {
  const recent = await listRecentDestinations();
  const next = [place, ...recent.filter((item) => item.id !== place.id)].slice(0, MAX_RECENT_DESTINATIONS);
  await AsyncStorage.setItem(RECENT_DESTINATIONS_KEY, JSON.stringify(next));
}
