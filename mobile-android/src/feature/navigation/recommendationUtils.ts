import type { Recommendation } from "@/src/core/api";

export function isRecommendationCurrent(
  recommendation: Recommendation,
  now: number = Date.now(),
): boolean {
  const expiresAt = Date.parse(recommendation.expiresAt);
  return recommendation.decision === "EN_ATTENTE"
    && Number.isFinite(expiresAt)
    && expiresAt > now;
}

export function formatRecommendationExpiry(recommendation: Recommendation): string {
  const expiresAt = Date.parse(recommendation.expiresAt);
  if (!Number.isFinite(expiresAt)) return "Validité indisponible";
  return `Valable jusqu’à ${new Date(expiresAt).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}
