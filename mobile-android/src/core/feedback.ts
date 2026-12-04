/** Formulaire de retour (RM-65) : logique pure, sans dépendance à Expo. */
export const FEEDBACK_CATEGORIES = [
  { value: 'GPS_IMPRECIS', label: 'GPS imprécis' },
  { value: 'ITINERAIRE_INCORRECT', label: 'Itinéraire incorrect' },
  { value: 'NAVIGATION', label: 'Problème de navigation' },
  { value: 'AUTRE', label: 'Autre' },
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]['value'];

export const MIN_FEEDBACK_DESCRIPTION = 5;
export const MAX_FEEDBACK_DESCRIPTION = 2000;

export function canSendFeedback(description: string): boolean {
  const length = description.trim().length;
  return length >= MIN_FEEDBACK_DESCRIPTION && length <= MAX_FEEDBACK_DESCRIPTION;
}

/** Message explicite en cas d'échec, notamment sans réseau (RM-65.6 / RM-66.5). */
export function feedbackErrorMessage(error: unknown): string {
  const e = error as { code?: string; status?: number; message?: string } | null;
  if (!e) return 'L’envoi a échoué. Réessayez plus tard.';
  if (e.code === 'NETWORK_ERROR' || e.status === 0) {
    return 'Envoi impossible : aucune connexion Internet. Vérifiez votre réseau puis réessayez.';
  }
  if (e.code === 'FEEDBACK_RATE_LIMITED') return 'Trop d’envois récents. Réessayez dans un moment.';
  if (e.code === 'FEEDBACK_DESCRIPTION_INVALID') return e.message ?? 'La description est invalide.';
  return e.message ? `L’envoi a échoué : ${e.message}` : 'L’envoi a échoué. Réessayez plus tard.';
}
