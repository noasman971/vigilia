// Lignes d'omission : courtes, vraies pour la messe lue, et rien quand il n'y a rien à dire.
import type { MassPartKey, OmittedItem } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { writeOmissionLine, writeOmittedWords } from '../../../src/screens/mass/omission-lines.ts';
import { omission } from './mass-fixtures.ts';

/** Première messe du jour du téléphone. */
const TODAY = { massNumber: 1, isToday: true };

describe('writeOmissionLine', () => {
  test.each<[MassPartKey, string]>([
    ['gloria', 'Pas de Gloria aujourd’hui.'],
    ['creed', 'Pas de Credo aujourd’hui.'],
    ['foot-of-the-altar', 'Pas de prières au bas de l’autel aujourd’hui.'],
    ['last-gospel', 'Pas de dernier Évangile aujourd’hui.'],
    ['leonine-prayers', 'Pas de prières de Léon XIII aujourd’hui.'],
    ['introit', 'Cette partie ne se dit pas aujourd’hui.'],
  ])('partie omise : %s', (key, line) => {
    expect(writeOmissionLine(key, omission('part'), TODAY)).toBe(line);
  });

  test.each<[OmittedItem, string]>([
    ['psalm-42', 'Pas de psaume 42 ici.'],
    ['gloria-patri', 'Pas de Gloria Patri ici.'],
    ['dominus-vobiscum', 'Pas de Dominus vobiscum ici.'],
    ['gospel-dialogue', 'Pas de Dominus vobiscum avant la Passion.'],
    ['prayer-for-peace', 'Pas de prière pour la paix aujourd’hui.'],
    ['kiss-of-peace', 'Pas de baiser de paix aujourd’hui.'],
    ['communion-of-the-faithful', 'Communion des fidèles : ce texte viendra plus tard.'],
    ['blessing', 'Pas de bénédiction aujourd’hui.'],
  ])('dans une partie : %s', (item, line) => {
    expect(writeOmissionLine('collect', omission(item), TODAY)).toBe(line);
  });

  test('dès la deuxième messe du jour, parle de cette messe', () => {
    expect(writeOmissionLine('last-gospel', omission('part'), { ...TODAY, massNumber: 3 })).toBe(
      'Pas de dernier Évangile à cette messe.',
    );
    expect(writeOmissionLine('conclusion', omission('blessing'), { ...TODAY, massNumber: 2 })).toBe(
      'Pas de bénédiction à cette messe.',
    );
  });

  test('un autre jour que celui du téléphone, parle de cette messe', () => {
    const otherDay = { massNumber: 1, isToday: false };
    expect(writeOmissionLine('gloria', omission('part'), otherDay)).toBe('Pas de Gloria à cette messe.');
    expect(writeOmissionLine('collect', omission('blessing'), otherDay)).toBe(
      'Pas de bénédiction à cette messe.',
    );
    expect(writeOmittedWords(otherDay)).toBe('pas à cette messe');
    expect(writeOmittedWords(TODAY)).toBe('pas aujourd’hui');
    expect(writeOmittedWords({ ...TODAY, massNumber: 2 })).toBe('pas à cette messe');
  });

  test('ne redit pas chaque jour qu’une messe basse n’a pas de baiser de paix', () => {
    expect(
      writeOmissionLine('communion-preparation', omission('kiss-of-peace', 'low-mass'), TODAY),
    ).toBeNull();
    expect(
      writeOmissionLine('communion-preparation', omission('kiss-of-peace', 'requiem'), TODAY),
    ).toBeNull();
  });
});
