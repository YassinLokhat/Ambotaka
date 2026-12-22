import {
  createContext,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { useColorScheme } from "react-native";

export type ThemeMode = "system" | "light" | "dark";

const palettes = {
  light: {
    background: "#F4F6F9",
    surface: "#FFFFFF",
    surfaceAlt: "#EEF2F7",
    text: "#1B2430",
    muted: "#526477",
    line: "#E3E8EF",
    primary: "#2878F0",
    primarySoft: "#E9F2FF",
    onPrimary: "#FFFFFF",
    trafficFree: "#17A673",
    trafficSlow: "#F2A900",
    trafficDense: "#E34B4B",
    trafficUnknown: "#737F8F",
    success: "#0B7551",
    successSoft: "#E6F6EF",
    warning: "#8B560C",
    warningSoft: "#FFF3D5",
    danger: "#B82E35",
    dangerSoft: "#FFF0EE",
    map: "#E8EFEB",
    mapLabel: "#4D6873",
    mapWater: "#D7E8E3",
    mapLand: "#EBE9DF",
    mapRoad: "#FFFFFF",
    mapRoadOutline: "#C7D0D0",
    mapRoadDark: "#2B3A49",
    mapRoadOutlineDark: "#3A4B5B",
    mapWaterDark: "#1A3941",
    mapLandDark: "#1C2B3C",
    shadow: "#1B24301A",
    nightSurface: "#142B45",
    nightText: "#FFFFFF",
    nightMuted: "#D9E8FB",
    splash: "#142B45",
    splashMuted: "#B5C8DF",
    splashTrack: "#365577",
    splashProgress: "#79AEFF",
    overlay: "#0B152299",
  },
  dark: {
    background: "#101820",
    surface: "#182432",
    surfaceAlt: "#223244",
    text: "#F4F7FB",
    muted: "#AAB6C5",
    line: "#344457",
    primary: "#5B9BFF",
    primarySoft: "#223E61",
    onPrimary: "#142B45",
    trafficFree: "#32C48D",
    trafficSlow: "#FFC247",
    trafficDense: "#FF6868",
    trafficUnknown: "#9AA7B7",
    success: "#53D3A1",
    successSoft: "#1B4038",
    warning: "#F5C26B",
    warningSoft: "#3A2F14",
    danger: "#FF8A90",
    dangerSoft: "#3B1F22",
    map: "#1E303B",
    mapLabel: "#AAB6C5",
    mapWater: "#D7E8E3",
    mapLand: "#EBE9DF",
    mapRoad: "#FFFFFF",
    mapRoadOutline: "#C7D0D0",
    mapRoadDark: "#2B3A49",
    mapRoadOutlineDark: "#3A4B5B",
    mapWaterDark: "#1A3941",
    mapLandDark: "#1C2B3C",
    shadow: "#00000033",
    nightSurface: "#0D1A29",
    nightText: "#FFFFFF",
    nightMuted: "#CDDEF3",
    splash: "#142B45",
    splashMuted: "#B5C8DF",
    splashTrack: "#365577",
    splashProgress: "#79AEFF",
    overlay: "#0B152299",
  },
} as const;

export type AppColors = (typeof palettes)[keyof typeof palettes];

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: AppColors;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>("system");
  const isDark = mode === "system" ? systemScheme === "dark" : mode === "dark";
  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark,
      colors: isDark ? palettes.dark : palettes.light,
      setMode,
      toggleTheme: () => setMode(isDark ? "light" : "dark"),
    }),
    [isDark, mode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme doit être utilisé dans ThemeProvider.");
  }
  return value;
}

export const typography = {
  body: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  display: "Poppins_600SemiBold",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;
