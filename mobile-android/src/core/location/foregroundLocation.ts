import * as Location from "expo-location";

export type ForegroundLocationResult =
  | { granted: false }
  | {
      granted: true;
      accuracyMeters: number | null;
      coordinate: { lat: number; lon: number };
      speedMps: number;
      headingDeg: number | null;
    };

async function getPosition(): Promise<ForegroundLocationResult> {
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    granted: true,
    accuracyMeters: position.coords.accuracy,
    coordinate: { lat: position.coords.latitude, lon: position.coords.longitude },
    speedMps: Math.max(0, position.coords.speed ?? 0),
    headingDeg: position.coords.heading,
  };
}

export async function requestForegroundLocation(): Promise<ForegroundLocationResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return { granted: false };
  return getPosition();
}

export async function getForegroundLocation(): Promise<ForegroundLocationResult> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) return { granted: false };
  return getPosition();
}
