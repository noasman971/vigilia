import { describe, expect, it } from 'vitest';
import {
  describeFailure,
  describeProgress,
  describeSpokenProgress,
  formatMegabytes,
  LAMP_COURSE,
} from '../../src/screens/installation/installation-view.ts';
import { formatTechnicalDetail } from '../../src/screens/installation/technical-detail.ts';

/** Taille de la base publique du 23 décembre 2026 : « 18,9 Mo ». */
const TOTAL = 18_927_616;

describe('formatMegabytes', () => {
  it('écrit une décimale et une virgule', () => {
    expect(formatMegabytes(TOTAL)).toBe('18,9');
    expect(formatMegabytes(0)).toBe('0,0');
  });
});

describe('describeProgress', () => {
  it('donne la part réellement reçue', () => {
    const view = describeProgress({ receivedBytes: 11_735_122, totalBytes: TOTAL });
    expect(view.progress).toEqual({ percent: 62, amount: '11,7 Mo sur 18,9' });
    expect(view.canRetry).toBe(false);
    expect(view.hasDetail).toBe(false);
  });

  it('ne donne aucun pourcentage tant que la taille totale est inconnue', () => {
    expect(describeProgress({ receivedBytes: 0, totalBytes: null }).progress).toEqual({
      percent: null,
      amount: null,
    });
    expect(describeProgress({ receivedBytes: 2_400_000, totalBytes: null }).progress).toEqual({
      percent: null,
      amount: '2,4 Mo',
    });
  });

  it('n’écrit « 100 % » qu’une fois tout reçu', () => {
    expect(describeProgress({ receivedBytes: TOTAL - 1, totalBytes: TOTAL }).progress?.percent).toBe(99);
    expect(describeProgress({ receivedBytes: TOTAL, totalBytes: TOTAL }).progress?.percent).toBe(100);
    expect(describeProgress({ receivedBytes: TOTAL * 2, totalBytes: TOTAL }).progress?.percent).toBe(100);
  });

  it('fait descendre la lampe avec la progression, sans jamais remonter', () => {
    const steps = [0, 0.1, 0.5, 0.9, 1].map(
      (share) => describeProgress({ receivedBytes: share * TOTAL, totalBytes: TOTAL }).lampShare,
    );
    expect(steps[0]).toBeCloseTo(LAMP_COURSE.start);
    expect(steps.at(-1)).toBeCloseTo(LAMP_COURSE.start + LAMP_COURSE.length);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(describeProgress({ receivedBytes: 5, totalBytes: null }).lampShare).toBe(LAMP_COURSE.start);
  });
});

describe('describeFailure', () => {
  it('dit la place à libérer, arrondie vers le haut', () => {
    const view = describeFailure({ reason: 'no-space', missingMegabytes: 11.2 });
    expect(view.title).toBe('Il manque de la place pour installer les textes.');
    expect(view.body).toBe('Libérez environ 12 Mo, puis réessayez.');
    expect(view).toMatchObject({ canRetry: true, hasDetail: false, progress: null });
  });

  it('ne donne pas de chiffre si la place manquante est inconnue', () => {
    expect(describeFailure({ reason: 'no-space' }).body).toBe('Libérez de la place, puis réessayez.');
  });

  it.each(['damaged', 'unreadable'] as const)('propose le détail si le fichier est %s', (reason) => {
    const view = describeFailure({ reason });
    expect(view.title).toBe('Les textes n’ont pas pu être installés.');
    expect(view).toMatchObject({ canRetry: true, hasDetail: true });
  });
});

describe('describeSpokenProgress', () => {
  it('dit le pourcentage et la quantité, ou rien', () => {
    expect(describeSpokenProgress({ percent: 62, amount: '11,7 Mo sur 18,9' })).toBe(
      '62 %, 11,7 Mo sur 18,9',
    );
    expect(describeSpokenProgress({ percent: null, amount: null })).toBeUndefined();
  });
});

describe('formatTechnicalDetail', () => {
  it('nomme l’app, le système et l’erreur', () => {
    const text = formatTechnicalDetail({
      appVersion: '0.3.0',
      systemName: 'android',
      systemVersion: 36,
      detail: 'Échec : damaged\nMD5 du fichier reçu : 00.\n',
    });
    expect(text).toBe('Vigilia 0.3.0\nSystème : android 36\nÉchec : damaged\nMD5 du fichier reçu : 00.');
  });

  it('dit ce qui manque', () => {
    const text = formatTechnicalDetail({
      appVersion: undefined,
      systemName: 'ios',
      systemVersion: '19.1',
      detail: undefined,
    });
    expect(text).toBe('Vigilia (version inconnue)\nSystème : ios 19.1\nAucun autre détail.');
  });
});
