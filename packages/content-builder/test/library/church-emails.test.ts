// Adresses électroniques des annuaires d'églises. Noms et adresses inventés.
import { describe, expect, test } from 'vitest';
import { removeChurchEmails } from '../../src/library/church-emails.ts';

const clean = (text: string) => removeChurchEmails('churches/c1', text);

describe('removeChurchEmails', () => {
  test.each([
    ['à la fin, après deux points', 'Sur rendez-vous : cure@paroisse.example', 'Sur rendez-vous'],
    ['suivie d’un point', 'Écrire à : cure.nord@paroisse.example.', 'Écrire à.'],
    ['entre parenthèses', 'Le père Untel (untel+1@paroisse.example) répond.', 'Le père Untel répond.'],
    [
      'annoncée entre parenthèses',
      'Sur demande (courriel : a_b@paroisse.example).',
      'Sur demande (courriel).',
    ],
    ['au milieu', 'Écrire à a@paroisse.example, puis venir.', 'Écrire à, puis venir.'],
    ['une espace après l’arobase', 'Courriel : cure@ paroisse-nord.example', 'Courriel'],
    [
      'un domaine en plusieurs parties',
      'Au 01 23 45 67 89 ou cure@mail.paroisse.example',
      'Au 01 23 45 67 89 ou',
    ],
    ['en lien', 'mailto:cure@paroisse.example', ''],
    ['seule sur sa ligne', 'Samedi à 17 h\ncure@paroisse.example', 'Samedi à 17 h'],
    ['deux lignes, deux adresses', 'A : a@x.example\nB : b@x.example', 'A\nB'],
  ])('%s', (_label, before, after) => {
    expect(clean(before)).toBe(after);
  });

  test.each([
    'Messe @ St. Jean, à 10 h',
    'Annonces : @paroisse_nord',
    'Impasse de l’@telier',
    'Samedi : 17 h - 18 h ; dimanche ( après la messe )  ',
    'https://paroisse.example/horaires',
  ])('laisse tel quel « %s »', (text) => {
    expect(clean(text)).toBe(text);
  });

  test('garde la forme du document : une phrase vidée garde son rang', () => {
    const document = { x: ['a@paroisse.example', 'Samedi'], e: [['Église', 48.5, null, [0, 1], true]] };
    expect(removeChurchEmails('churches/confessio', document)).toEqual({ ...document, x: ['', 'Samedi'] });
  });

  test('ne touche pas aux autres documents', () => {
    const words = { note: 'Écrire à a@paroisse.example' };
    expect(removeChurchEmails('devotions', words)).toBe(words);
  });
});
