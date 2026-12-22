import { useEffect } from "react";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins";
import { ThemeProvider, useTheme } from "@/src/core/theme";
import { MapPreferencesProvider } from "@/src/feature/map/map-preferences";

function NavigationRoot() {
  const { colors, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="(onboarding)" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="destination" />
        <Stack.Screen name="destination-map" />
        <Stack.Screen name="routes" />
        <Stack.Screen name="navigation" />
        <Stack.Screen name="navigation-interrupted" />
        <Stack.Screen name="reroute" />
        <Stack.Screen name="trip-summary" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="report" />
        <Stack.Screen name="report-location" />
        <Stack.Screen name="report-review" />
        <Stack.Screen name="report-sent" />
        <Stack.Screen name="incident/[id]" />
        <Stack.Screen name="history/[id]" />
        <Stack.Screen name="dev-states" options={{ presentation: "modal" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Poppins_600SemiBold,
  });

  useEffect(() => {
    if (error) {
      throw error;
    }
  }, [error]);

  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MapPreferencesProvider>
          <NavigationRoot />
        </MapPreferencesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
