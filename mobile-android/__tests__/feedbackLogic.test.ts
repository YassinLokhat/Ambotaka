import { canSendFeedback, FEEDBACK_CATEGORIES, feedbackErrorMessage } from '../src/core/feedback';

describe('retours utilisateurs (RM-65/RM-66)', () => {
  it('accepte une description nettoyée d’au moins 5 caractères', () => {
    expect(canSendFeedback('Bonjour')).toBe(true);
    expect(canSendFeedback('   GPS faux   ')).toBe(true);
    expect(canSendFeedback('   a   ')).toBe(false);
  });

  it('refuse une description vide ou trop longue', () => {
    expect(canSendFeedback('')).toBe(false);
    expect(canSendFeedback('abcd')).toBe(false);
    expect(canSendFeedback('a'.repeat(2001))).toBe(false);
  });

  it('propose les catégories attendues sans donnée personnelle', () => {
    expect(FEEDBACK_CATEGORIES.map((c) => c.value)).toEqual(['GPS_IMPRECIS', 'ITINERAIRE_INCORRECT', 'NAVIGATION', 'AUTRE']);
  });

  it('explique clairement une absence de réseau', () => {
    expect(feedbackErrorMessage({ code: 'NETWORK_ERROR', status: 0 })).toMatch(/connexion Internet/i);
    expect(feedbackErrorMessage({ code: 'FEEDBACK_RATE_LIMITED', status: 429 })).toMatch(/Trop d’envois/i);
  });
});
