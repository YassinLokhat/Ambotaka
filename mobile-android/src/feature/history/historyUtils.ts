import type { TripSummary } from "@/src/feature/navigation/tripStore";

export type HistoryTrip = TripSummary & {
  from: string;
  to: string;
  date: string;
  dateLong: string;
  statusLabel: "Terminé" | "Interrompu" | "Expiré";
  minutes: number;
  kilometers: string;
  departure: string;
  arrival: string;
  recent: boolean;
};

function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function formatDay(value: string): { short: string; long: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { short: "Date indisponible", long: "Date indisponible" };
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const sameDate = (left: Date, right: Date) => left.toDateString() === right.toDateString();
  const label = sameDate(date, today)
    ? "Aujourd’hui"
    : sameDate(date, yesterday)
      ? "Hier"
      : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  return {
    short: `${label} · ${formatTime(value)}`,
    long: `${label} à ${formatTime(value)}`,
  };
}

export function toHistoryTrip(summary: TripSummary): HistoryTrip {
  const durationSeconds = Number.isFinite(summary.durationSeconds) ? Math.max(0, summary.durationSeconds) : 0;
  const startedAt = Date.parse(summary.startedAt);
  const date = formatDay(summary.startedAt);
  const distanceMeters = Number.isFinite(summary.distanceMeters) ? Math.max(0, summary.distanceMeters) : 0;
  return {
    ...summary,
    from: "Ma position",
    to: summary.destinationName || "Destination non conservée",
    date: date.short,
    dateLong: date.long,
    statusLabel: summary.status === "TERMINE"
      ? "Terminé"
      : summary.status === "EXPIRE"
        ? "Expiré"
        : "Interrompu",
    minutes: Math.round(durationSeconds / 60),
    kilometers: distanceMeters > 0
      ? (distanceMeters / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })
      : "—",
    departure: formatTime(summary.startedAt),
    arrival: formatTime(summary.endedAt),
    recent: Number.isFinite(startedAt) && Date.now() - startedAt <= 7 * 24 * 60 * 60 * 1000,
  };
}
