import { AppParams } from '../../shared/parameters/parameters.service';

/** Tranches de 2 heures de RM-26, interprétées en intervalles semi-ouverts [début, fin[. */
export const PROFILE_SLOTS = [
  'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12',
] as const;
export type ProfileSlot = typeof PROFILE_SLOTS[number];

export const PROFILE_SLOT_LABELS: Record<ProfileSlot, string> = {
  T1: '00:00–02:00', T2: '02:00–04:00', T3: '04:00–06:00', T4: '06:00–08:00',
  T5: '08:00–10:00', T6: '10:00–12:00', T7: '12:00–14:00', T8: '14:00–16:00',
  T9: '16:00–18:00', T10: '18:00–20:00', T11: '20:00–22:00', T12: '22:00–00:00',
};

/** Index 0 = lundi, 6 = dimanche (ISO-8601). */
export const PROFILE_DAY_LABELS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export interface LocalClock {
  dayOfWeek: number;
  slot: ProfileSlot;
  hour: number;
  /** Date locale au format YYYY-MM-DD, utile au planificateur quotidien. */
  dateKey: string;
}

/**
 * Heure locale à partir d'un décalage UTC fixe. Antananarivo n'applique pas d'heure d'été
 * (UTC+3 toute l'année), ce qui permet d'éviter une dépendance à la base de fuseaux horaires.
 */
export function localClock(at: Date, utcOffsetMinutes: number): LocalClock {
  const offset = Number.isFinite(utcOffsetMinutes) ? utcOffsetMinutes : 0;
  const local = new Date(at.getTime() + Math.round(offset) * 60_000);
  const hour = local.getUTCHours();
  const day = local.getUTCDay();
  return {
    dayOfWeek: day === 0 ? 7 : day,
    slot: PROFILE_SLOTS[Math.floor(hour / 2)],
    hour,
    dateKey: local.toISOString().slice(0, 10),
  };
}

export interface ProfileAggregate {
  /** Nombre de fenêtres d'agrégation valides (une durée observée par fenêtre). */
  windows: number;
  distinctDays: number;
  medianDurationSeconds: number;
  p25DurationSeconds: number;
  p75DurationSeconds: number;
}

/**
 * Confiance initiale du MVP (à calibrer) : stabilité × récurrence × volume.
 * - stabilité : 1 - dispersion relative (IQR / médiane), plafonnée à 1 ;
 * - récurrence : jours distincts / profiles.fullDays, plafonnée à 1 ;
 * - volume : fenêtres / profiles.minSamples, plafonnée à 1.
 * Une série très dispersée ou concentrée sur un seul jour n'atteint pas 0,6.
 */
export function profileConfidence(
  a: ProfileAggregate,
  p: Pick<AppParams, 'profiles.fullDays' | 'profiles.minSamples'>,
): number {
  const windows = Math.max(0, Math.floor(a.windows));
  const median = a.medianDurationSeconds;
  if (windows <= 0 || !Number.isFinite(median) || median <= 0) return 0;
  const iqr = Math.max(0, a.p75DurationSeconds - a.p25DurationSeconds);
  const stability = Math.max(0, 1 - Math.min(1, iqr / median));
  const fullDays = Math.max(1, p['profiles.fullDays']);
  const minSamples = Math.max(1, p['profiles.minSamples']);
  const recurrence = Math.min(1, Math.max(0, a.distinctDays) / fullDays);
  const volume = Math.min(1, windows / minSamples);
  return Math.round(stability * recurrence * volume * 100) / 100;
}

/** Critères d'utilisation de RM-25 / RM-30. */
export function profileUsable(
  profile: { sampleCount: number; confidence: number },
  p: Pick<AppParams, 'profiles.minSamples' | 'profiles.minConfidence'>,
): boolean {
  return profile.sampleCount >= p['profiles.minSamples'] && profile.confidence >= p['profiles.minConfidence'];
}
