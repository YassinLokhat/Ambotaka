import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

export type MapDisplayMode = "liberty" | "3d";

type MapPreferencesValue = {
  displayMode: MapDisplayMode;
  loading: boolean;
  error: string | null;
  setDisplayMode: (mode: MapDisplayMode) => Promise<void>;
};

const MAP_DISPLAY_MODE_KEY = "ambotaka.map-display-mode.v1";
const MapPreferencesContext = createContext<MapPreferencesValue | null>(null);

export function MapPreferencesProvider({ children }: PropsWithChildren) {
  const [displayMode, setDisplayModeState] = useState<MapDisplayMode>("liberty");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(MAP_DISPLAY_MODE_KEY)
      .then((saved) => {
        if (active && (saved === "liberty" || saved === "3d")) setDisplayModeState(saved);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error
            ? `Le mode de carte n’a pas pu être chargé : ${cause.message}`
            : "Le mode de carte n’a pas pu être chargé.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const setDisplayMode = useCallback(async (mode: MapDisplayMode) => {
    try {
      await AsyncStorage.setItem(MAP_DISPLAY_MODE_KEY, mode);
      setDisplayModeState(mode);
      setError(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Erreur de stockage inconnue.";
      setError(`Le mode de carte n’a pas pu être enregistré : ${message}`);
      throw cause;
    }
  }, []);

  const value = useMemo(
    () => ({ displayMode, loading, error, setDisplayMode }),
    [displayMode, error, loading, setDisplayMode],
  );
  return <MapPreferencesContext.Provider value={value}>{children}</MapPreferencesContext.Provider>;
}

export function useMapPreferences() {
  const value = useContext(MapPreferencesContext);
  if (!value) throw new Error("useMapPreferences doit être utilisé dans MapPreferencesProvider.");
  return value;
}
