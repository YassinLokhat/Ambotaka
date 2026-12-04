import { createHash } from 'crypto';

/** Catégories proposées par RM-65. La catégorie reste facultative côté API. */
export const FEEDBACK_CATEGORIES = ['GPS_IMPRECIS', 'ITINERAIRE_INCORRECT', 'NAVIGATION', 'AUTRE'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

/** Statuts de traitement administrés par RM-67. */
export const FEEDBACK_STATUSES = ['NOUVEAU', 'EN_COURS', 'RESOLU', 'REJETE'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const DEFAULT_FEEDBACK_CATEGORY: FeedbackCategory = 'AUTRE';
export const MIN_FEEDBACK_DESCRIPTION = 5;
export const ABSOLUTE_MAX_FEEDBACK_DESCRIPTION = 5000;

/** Aucun journal ni identifiant n'est ajouté : la description est seulement nettoyée puis bornée. */
export function normalizeFeedbackDescription(input: string): string {
  return input.replace(/\u0000/g, '').trim();
}

/**
 * Empreinte non réversible utilisée pour le quota : l'identifiant d'installation et l'adresse IP
 * ne sont jamais stockés en clair, et ne sont pas liés au retour enregistré.
 */
export function feedbackSubjectHash(kind: 'installation' | 'ip', value: string): string {
  return createHash('sha256').update(`${kind}:${value}`).digest('hex');
}

export function clampInt(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.min(max, Math.max(min, n));
}
