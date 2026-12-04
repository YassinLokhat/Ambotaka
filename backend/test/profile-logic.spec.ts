import { PARAM_DEFAULTS as p } from '../src/shared/parameters/parameters.service';
import {
  localClock, profileConfidence, profileUsable, PROFILE_SLOTS,
} from '../src/modules/profiles/profile-logic';

describe('profils historiques — logique', () => {
  const at = (hour: number, minute = 0) => new Date(Date.UTC(2026, 11, 2, hour, minute)); // mercredi

  it('applique des tranches semi-ouvertes de 2 heures (RM-26)', () => {
    expect(PROFILE_SLOTS).toHaveLength(12);
    expect(localClock(at(0, 0), 0).slot).toBe('T1');
    expect(localClock(at(1, 59), 0).slot).toBe('T1');
    expect(localClock(at(5, 59), 0).slot).toBe('T3');
    expect(localClock(at(6, 0), 0).slot).toBe('T4');
    expect(localClock(at(7, 59), 0).slot).toBe('T4');
    expect(localClock(at(8, 0), 0).slot).toBe('T5');
    expect(localClock(at(21, 59), 0).slot).toBe('T11');
    expect(localClock(at(22, 0), 0).slot).toBe('T12');
    expect(localClock(at(23, 59), 0).slot).toBe('T12');
  });

  it('calcule le jour ISO et l’heure locale avec un décalage fixe', () => {
    const d = new Date(Date.UTC(2026, 11, 2, 23, 30)); // mercredi 23:30 UTC
    expect(localClock(d, 0)).toMatchObject({ dayOfWeek: 3, slot: 'T12', hour: 23 });
    expect(localClock(d, 180)).toMatchObject({ dayOfWeek: 4, slot: 'T2', hour: 2 }); // jeudi 02:30 à Antananarivo
  });

  it('confiance : stabilité, récurrence et volume (formule initiale)', () => {
    const base = { windows: 10, distinctDays: 4, medianDurationSeconds: 60, p25DurationSeconds: 57, p75DurationSeconds: 63 };
    expect(profileConfidence(base, p)).toBeGreaterThanOrEqual(0.6);
    expect(profileConfidence({ ...base, distinctDays: 1 }, p)).toBeLessThan(0.6);
    expect(profileConfidence({ ...base, p25DurationSeconds: 30, p75DurationSeconds: 90 }, p))
      .toBeLessThan(profileConfidence(base, p));
    expect(profileConfidence({ ...base, windows: 5 }, p)).toBeLessThan(profileConfidence(base, p));
    expect(profileConfidence({ ...base, medianDurationSeconds: 0 }, p)).toBe(0);
  });

  it('applique les seuils d’utilisation de RM-25 / RM-30', () => {
    expect(profileUsable({ sampleCount: 10, confidence: 0.6 }, p)).toBe(true);
    expect(profileUsable({ sampleCount: 9, confidence: 1 }, p)).toBe(false);
    expect(profileUsable({ sampleCount: 10, confidence: 0.59 }, p)).toBe(false);
  });
});
