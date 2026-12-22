import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const NOTIFICATIONS_KEY = "ambotaka.notifications.v1";
const MAX_NOTIFICATIONS = 100;

export type NotificationTarget =
  | { screen: "incident"; incidentId: string }
  | { screen: "trip"; tripId: string }
  | { screen: "navigation" }
  | { screen: "reroute" }
  | { screen: "profile" }
  | { screen: "map" };

export type AppNotification = {
  id: string;
  eventKey: string;
  category: "NAVIGATION" | "TRAFFIC" | "RECOMMENDATION" | "INCIDENT" | "PRIVACY" | "SYNC";
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
  target: NotificationTarget;
};

type NewNotification = Omit<AppNotification, "id" | "createdAt" | "readAt">;

function isNotificationTarget(value: unknown): value is NotificationTarget {
  if (!value || typeof value !== "object") return false;
  const target = value as Partial<NotificationTarget>;
  switch (target.screen) {
    case "incident":
      return typeof target.incidentId === "string";
    case "trip":
      return typeof target.tripId === "string";
    case "navigation":
    case "reroute":
    case "profile":
    case "map":
      return true;
    default:
      return false;
  }
}

function isAppNotification(value: unknown): value is AppNotification {
  if (!value || typeof value !== "object") return false;
  const notification = value as Partial<AppNotification>;
  return typeof notification.id === "string"
    && typeof notification.eventKey === "string"
    && ["NAVIGATION", "TRAFFIC", "RECOMMENDATION", "INCIDENT", "PRIVACY", "SYNC"].includes(String(notification.category))
    && typeof notification.title === "string"
    && typeof notification.message === "string"
    && typeof notification.createdAt === "string"
    && (notification.readAt === null || typeof notification.readAt === "string")
    && isNotificationTarget(notification.target);
}

async function readAll(): Promise<AppNotification[]> {
  const saved = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every(isAppNotification)) {
    throw new Error("Les notifications enregistrées sur cet appareil sont illisibles.");
  }
  return parsed;
}

export async function listNotifications(): Promise<AppNotification[]> {
  return (await readAll()).sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}

export async function countUnreadNotifications(): Promise<number> {
  return (await readAll()).filter((item) => item.readAt === null).length;
}

export async function recordNotification(input: NewNotification): Promise<void> {
  const notifications = await readAll();
  if (notifications.some((item) => item.eventKey === input.eventKey)) return;
  const next: AppNotification = {
    ...input,
    id: Crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    readAt: null,
  };
  await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify([next, ...notifications].slice(0, MAX_NOTIFICATIONS)));
}

export async function markNotificationRead(id: string): Promise<void> {
  const notifications = await readAll();
  const next = notifications.map((item) => item.id === id
    ? { ...item, readAt: item.readAt ?? new Date().toISOString() }
    : item);
  await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
}

export async function markAllNotificationsRead(): Promise<void> {
  const readAt = new Date().toISOString();
  const notifications = await readAll();
  await AsyncStorage.setItem(
    NOTIFICATIONS_KEY,
    JSON.stringify(notifications.map((item) => ({ ...item, readAt: item.readAt ?? readAt }))),
  );
}
