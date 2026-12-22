import { Tabs } from "expo-router";
import {
  IconAlertTriangle,
  IconMap,
  IconRoute,
  IconHistory,
  IconUser,
} from "@tabler/icons-react-native";
import { useTheme } from "@/src/core/theme";

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: colors.primarySoft,
        tabBarItemStyle: { borderRadius: 12, marginHorizontal: 2, marginVertical: 3 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          height: 62,
          paddingBottom: 6,
          paddingTop: 5,
        },
        tabBarLabelStyle: { fontFamily: "Inter_600SemiBold", fontSize: 10 },
      }}
    >
      <Tabs.Screen name="map" options={{ title: "Carte", tabBarIcon: ({ color }) => <IconMap size={21} color={color} /> }} />
      <Tabs.Screen name="trips" options={{ title: "Trajets", tabBarIcon: ({ color }) => <IconRoute size={21} color={color} /> }} />
      <Tabs.Screen name="incidents" options={{ title: "Incidents", tabBarIcon: ({ color }) => <IconAlertTriangle size={21} color={color} /> }} />
      <Tabs.Screen name="history" options={{ title: "Historique", tabBarIcon: ({ color }) => <IconHistory size={21} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: ({ color }) => <IconUser size={21} color={color} /> }} />
    </Tabs>
  );
}
