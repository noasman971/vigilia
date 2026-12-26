// « L'image suit l'heure », et chaque fête a la sienne : tout se lit dans les titres latins de la base.
import { describe, expect, test } from 'vitest';
import {
  findDayMoment,
  findFeastGravure,
  findGospelGravure,
  HOUR_GRAVURES,
} from '../../src/gravures/choose-gravure.ts';
import { GRAVURE_RATIOS } from '../../src/gravures/gravure-names.ts';

test('la gravure du moment : matin à 5 h, midi à 11 h, soir à 17 h, nuit à 21 h', () => {
  const moments = Array.from({ length: 24 }, (_, hour) => findDayMoment(hour));
  const changes = moments.flatMap((moment, hour) =>
    moment === moments[(hour + 23) % 24] ? [] : [`${hour} h : ${moment}`],
  );
  expect(changes).toEqual(['5 h : matin', '11 h : midi', '17 h : soir', '21 h : nuit']);
});

describe('findFeastGravure', () => {
  test.each([
    ['In Nativitate Domini', 'f-noel'],
    ['S. Joannis Apostoli et Evangelistæ', 'f-jean'],
    ['In Nativitate S. Joannis Baptistæ', 'jean-baptiste'],
    ['In Nativitate Beatæ Mariæ Virginis', 'vierge'],
    ['Feria Sexta in Passione et Morte Domini', 'm-crucifiement'],
    ['In Vigilia Ascensionis', 'f-ascension'],
    ['In Ascensione Domini', 'f-ascension'],
    ['In Vigilia Assumptionis B.M.V.', 'f-assomption'],
    ['SS. Apostolorum Petri et Pauli', 'f-pierre'],
    ['S. Matthæi Apostoli et Evangelistæ', 'ev-mt'],
    ['S. Matthiæ Apostoli', 'apotres'],
    ['In Commemoratione Omnium Fidelium Defunctorum', 'defunts'],
  ])('%s', (title, gravure) => {
    expect(findFeastGravure(title)).toBe(gravure);
  });

  test('un jour sans gravure à lui n’en prend pas une au hasard', () => {
    for (const title of ['', 'Dominica II Post Pentecosten', 'S. Laurentii Martyris'])
      expect(findFeastGravure(title), title).toBeNull();
  });
});

describe('findGospelGravure', () => {
  // Chaque façon d'écrire le livre dans la base.
  test.each([
    ['Matt 5:1-12', 'ev-mt'],
    ['Marc 16:1-7', 'ev-mc'],
    ['Luc 2:1-14', 'ev-lc'],
    ['Luc. 2:1-14', 'ev-lc'],
    ['Joann 21:19-24', 'ev-jn'],
    ['Joannes 1:1-14', 'ev-jn'],
    ['Joh 8:21-29', 'ev-jn'],
  ])('%s', (reference, gravure) => {
    expect(findGospelGravure(reference)).toBe(gravure);
  });

  test('un autre livre n’a pas d’évangéliste', () => {
    expect(findGospelGravure('Isa 2:1-5')).toBeNull();
    expect(findGospelGravure('')).toBeNull();
  });
});

test('chaque heure de l’office a une gravure de l’app, différente des autres', () => {
  const gravures = Object.values(HOUR_GRAVURES);
  expect(new Set(gravures).size).toBe(8);
  for (const gravure of gravures) expect(GRAVURE_RATIOS[gravure], gravure).toBeGreaterThan(0);
});
