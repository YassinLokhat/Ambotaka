import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import type { Coordinate, Recommendation, RouteOption } from "@/src/core/api";

const ACTIVE_TRIP_KEY = "ambotaka.active-trip.v1";
const TRIP_HISTORY_KEY = "ambotaka.trip-history.v1";
const LAST_TRIP_KEY = "ambotaka.last-trip.v1";
const MAX_SAVED_TRIPS = 100;

export type TripStatus = "TERMINE" | "INTERROMPU";

export type TripSummary = {
  id: string;
  destinationName: string;
  startedAt: string;
  endedAt: string;
  distanceMeters: number;
  durationSeconds: number;
  status: TripStatus;
};

export type ActiveTrip = {
  id: string;
  sessionId: string;
  origin: Coordinate;
  originAccuracyMeters: number | null;
  originName: string;
  destination: Coordinate;
  destinationName: string;
  route: RouteOption;
  recommendation: Recommendation | null;
  startedAt: string;
  stepIndex: number;
};

export async function beginTrip(input: Omit<ActiveTrip, "id" | "sessionId" | "startedAt" | "stepIndex" | "recommendation">): Promise<ActiveTrip> {
  const trip: ActiveTrip = {
    ...input,
    recommendation: null,
    id: Crypto.randomUUID(),
    sessionId: Crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    stepIndex: 0,
  };
  await AsyncStorage.setItem(ACTIVE_TRIP_KEY, JSON.stringify(trip));
  return trip;
}

export async function getActiveTrip(): Promise<ActiveTrip | null> {
  const saved = await AsyncStorage.getItem(ACTIVE_TRIP_KEY);
  if (!saved) return null;
  const parsed: unknown = JSON.parse(saved);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Le trajet actif enregistré est illisible.");
  }
  const trip = parsed as Partial<ActiveTrip>;
  if (
    typeof trip.id !== "string"
    || typeof trip.sessionId !== "string"
    || typeof trip.destinationName !== "string"
    || typeof trip.startedAt !== "string"
    || !trip.route
    || !trip.origin
    || !trip.destination
  ) {
    throw new Error("Le trajet actif enregistré est incomplet.");
  }
  return { ...trip as ActiveTrip, recommendation: trip.recommendation ?? null };
}

export async function updateActiveTrip(updates: Partial<Pick<ActiveTrip, "route" | "stepIndex" | "recommendation">>): Promise<void> {
  const active = await getActiveTrip();
  if (!active) throw new Error("Aucun trajet actif n’a été trouvé.");
  await AsyncStorage.setItem(ACTIVE_TRIP_KEY, JSON.stringify({ ...active, ...updates }));
}

export async function listTripHistory(): Promise<TripSummary[]> {
  const saved = await AsyncStorage.getItem(TRIP_HISTORY_KEY);
  return saved ? JSON.parse(saved) as TripSummary[] : [];
}

export async function finishTrip(status: TripStatus): Promise<TripSummary | null> {
  const active = await getActiveTrip();
  if (!active) return null;

  const summary: TripSummary = {
    id: active.id,
    destinationName: active.destinationName,
    startedAt: active.startedAt,
    endedAt: new Date().toISOString(),
    distanceMeters: active.route.distanceMeters,
    durationSeconds: Math.max(0, Math.round((Date.now() - Date.parse(active.startedAt)) / 1000)),
    status,
  };
  const history = await listTripHistory();
  await AsyncStorage.setItem(TRIP_HISTORY_KEY, JSON.stringify([summary, ...history].slice(0, MAX_SAVED_TRIPS)));
  await AsyncStorage.setItem(LAST_TRIP_KEY, JSON.stringify(summary));
  await AsyncStorage.removeItem(ACTIVE_TRIP_KEY);
  return summary;
}

export async function getLastTrip(): Promise<TripSummary | null> {
  const saved = await AsyncStorage.getItem(LAST_TRIP_KEY);
  return saved ? JSON.parse(saved) as TripSummary : null;
}

export async function getTripSummary(id: string): Promise<TripSummary | null> {
  const history = await listTripHistory();
  return history.find((trip) => trip.id === id) ?? null;
}

export async function removeTrip(id: string): Promise<void> {
  const history = await listTripHistory();
  await AsyncStorage.setItem(TRIP_HISTORY_KEY, JSON.stringify(history.filter((trip) => trip.id !== id)));
}

export async function clearTripHistory(): Promise<void> {
  await AsyncStorage.multiRemove([TRIP_HISTORY_KEY, LAST_TRIP_KEY]);
}
