import { describe, expect, test } from 'vitest';
import { selectAnnouncement } from '../../src/accessibility/select-announcement.ts';

const ANDROID = { isNews: false, hasLiveRegions: true };
const IOS = { isNews: false, hasLiveRegions: false };

describe('phrase d’état', () => {
  test('au premier rendu, elle se tait', () => {
    expect(selectAnnouncement({ previous: undefined, sentence: 'Prêt.', ...IOS })).toBeNull();
    expect(selectAnnouncement({ previous: undefined, sentence: 'Prêt.', ...ANDROID })).toBeNull();
  });

  test('une nouvelle se dit dès son arrivée, sur les deux téléphones', () => {
    const arrival = { previous: undefined, sentence: 'Échec.', isNews: true };
    expect(selectAnnouncement({ ...arrival, hasLiveRegions: false })).toBe('Échec.');
    expect(selectAnnouncement({ ...arrival, hasLiveRegions: true })).toBe('Échec.');
    expect(selectAnnouncement({ ...arrival, sentence: null, hasLiveRegions: true })).toBeNull();
  });

  test('changée, elle se dit sur iOS ; Android lit déjà sa zone', () => {
    expect(selectAnnouncement({ previous: null, sentence: 'Effacé.', ...IOS })).toBe('Effacé.');
    expect(selectAnnouncement({ previous: 'Essai.', sentence: 'Échec.', ...IOS })).toBe('Échec.');
    expect(selectAnnouncement({ previous: null, sentence: 'Effacé.', ...ANDROID })).toBeNull();
    expect(
      selectAnnouncement({ previous: 'Essai.', sentence: 'Échec.', isNews: true, hasLiveRegions: true }),
    ).toBeNull();
  });

  test('inchangée ou retirée, rien ne se dit', () => {
    expect(selectAnnouncement({ previous: 'Prêt.', sentence: 'Prêt.', ...IOS })).toBeNull();
    expect(selectAnnouncement({ previous: 'Prêt.', sentence: null, ...IOS })).toBeNull();
  });
});
