import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { IconBell, IconChevronRight, IconChecks } from "@tabler/icons-react-native";
import { AppBanner, AppHeader, AppPill, AppScreen, AppText } from "@/src/core/ui";
import { spacing, typography, useTheme } from "@/src/core/theme";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/src/feature/notifications/notificationStore";

const categoryLabels: Record<AppNotification["category"], string> = {
  NAVIGATION: "Navigation",
  TRAFFIC: "Trafic",
  RECOMMENDATION: "Itinéraire",
  INCIDENT: "Incident",
  PRIVACY: "Confidentialité",
  SYNC: "Synchronisation",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date indisponible";
  return date.toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setNotifications(await listNotifications());
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : "Les notifications n’ont pas pu être chargées.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadNotifications();
  }, [loadNotifications]));

  const markAllRead = async () => {
    try {
      await markAllNotificationsRead();
      await loadNotifications();
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : "Les notifications n’ont pas pu être marquées comme lues.");
    }
  };

  const openNotification = async (item: AppNotification) => {
    try {
      await markNotificationRead(item.id);
      setNotifications((current) => current.map((notification) => notification.id === item.id
        ? { ...notification, readAt: notification.readAt ?? new Date().toISOString() }
        : notification));
      switch (item.target.screen) {
        case "incident":
          router.push(`/incident/${item.target.incidentId}`);
          break;
        case "trip":
          router.push(`/history/${item.target.tripId}`);
          break;
        case "navigation":
          router.push("/navigation");
          break;
        case "reroute":
          router.push("/reroute");
          break;
        case "profile":
          router.push("/(tabs)/profile");
          break;
        case "map":
          router.push("/(tabs)/map");
          break;
      }
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : "La notification n’a pas pu être ouverte.");
    }
  };

  const unreadCount = notifications.filter((item) => item.readAt === null).length;

  return (
    <AppScreen>
      <AppHeader
        title="Notifications"
        back
        right={unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tout marquer comme lu"
            onPress={() => void markAllRead()}
            style={[styles.markAll, { backgroundColor: colors.primarySoft }]}
          >
            <IconChecks size={19} color={colors.primary} />
          </Pressable>
        ) : null}
      />
      {error ? (
        <View style={styles.error}>
          <AppBanner tone="danger" title="Notifications indisponibles" message={error} />
          <Pressable accessibilityRole="button" onPress={() => void loadNotifications()}>
            <AppText style={{ color: colors.primary, fontFamily: typography.semibold }}>Réessayer</AppText>
          </Pressable>
        </View>
      ) : null}
      {loading ? (
        <View style={styles.empty}>
          <AppText variant="muted">Chargement des notifications…</AppText>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.empty}>
          <IconBell size={30} color={colors.muted} />
          <AppText variant="title">Aucune notification</AppText>
          <AppText variant="muted" style={styles.center}>
            Les événements de vos trajets et contributions apparaîtront ici. Les notifications sont conservées sur cet appareil.
          </AppText>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.readAt ? "Lue" : "Non lue"} · ${categoryLabels[item.category]} · ${item.title}`}
              onPress={() => void openNotification(item)}
              style={[
                styles.item,
                {
                  backgroundColor: item.readAt ? colors.surface : colors.primarySoft,
                  borderColor: colors.line,
                },
              ]}
            >
              <View style={[styles.mark, { backgroundColor: item.readAt ? colors.surfaceAlt : colors.primary }]} />
              <View style={styles.copy}>
                <View style={styles.meta}>
                  <AppPill tone={item.category === "INCIDENT" ? "warning" : "blue"}>
                    {categoryLabels[item.category]}
                  </AppPill>
                  <AppText variant="muted">{formatDate(item.createdAt)}</AppText>
                </View>
                <AppText style={styles.title}>{item.title}</AppText>
                <AppText variant="muted">{item.message}</AppText>
              </View>
              <IconChevronRight size={18} color={colors.muted} />
            </Pressable>
          )}
        />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  markAll: { alignItems: "center", borderRadius: 12, height: 44, justifyContent: "center", width: 44 },
  error: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  empty: { alignItems: "center", flex: 1, gap: spacing.md, justifyContent: "center", padding: spacing.xl },
  center: { textAlign: "center" },
  list: { gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.xxl },
  item: { alignItems: "center", borderRadius: 16, borderWidth: 1, flexDirection: "row", gap: spacing.md, padding: spacing.md },
  mark: { borderRadius: 5, height: 10, width: 10 },
  copy: { flex: 1, gap: spacing.xs },
  meta: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "space-between" },
  title: { fontFamily: typography.semibold },
});
