// L'horaire habituel, quand les dates du relevé sont passées : lu en entier, ou pas du tout.
import { describe, expect, it } from 'vitest';
import { listComingSlots } from '../../src/churches/church-times.ts';
import { readWeeklyRules, USUAL_NOTE } from '../../src/churches/weekly-sentences.ts';
import { confessio, openChurches, RELEASE, uuid } from './directory-fixtures.ts';

const read = (sentence: string) => readWeeklyRules([sentence]).map((rule) => rule.slice(0, 3));

describe('une phrase', () => {
  it.each([
    ['Toutes les semaines le samedi de 17:30 à 18:15.', [64, 1050, 1095]],
    ['Toutes les semaines les mardi, jeudi et vendredi de 18:00 à 18:45.', [4 + 16 + 32, 1080, 1125]],
    ['Tous les jours de 09:00 à 12:00.', [127, 540, 720]],
    ['Toutes les semaines le dimanche à partir de 10:00.', [1, 600, 0]],
  ])('« %s »', (sentence, rule) => {
    expect(read(sentence)).toEqual([rule]);
  });

  it.each([
    'Toutes les semaines le samedi de 17:30 à 18:15, sauf pendant les vacances scolaires.',
    'En été, toutes les semaines le samedi de 17:30 à 18:15.',
    'Le premier samedi du mois de 17:30 à 18:15.',
    'Le samedi 2 janvier 2027 de 17:30 à 18:15.',
  ])('laissée, il faudrait deviner : « %s »', (sentence) => {
    expect(read(sentence)).toEqual([]);
  });
});

describe('une église de Confessio', () => {
  const listAt = (date: string) => {
    const directory = openChurches({
      confessio: {
        x: ['Toutes les semaines le samedi de 17:30 à 18:15.'],
        e: [confessio(uuid('1'), { sentences: [0], dates: [5, 1050, 1095] })],
      },
    });
    const church = directory.find(uuid('1'));
    if (church === null) throw new Error('Église absente.');
    return listComingSlots(church, { date, minute: 600 }, RELEASE);
  };

  it('dit ses dates annoncées tant qu’il en reste', () => {
    expect(listAt('2026-12-28').map((slot) => slot.slice(0, 3))).toEqual([[5, 1050, 1095]]);
  });

  it('puis l’horaire habituel, et dit de le vérifier', () => {
    const [slot] = listAt('2027-02-01');
    expect(slot).toEqual([5, 1050, 1095, USUAL_NOTE]);
  });
});
