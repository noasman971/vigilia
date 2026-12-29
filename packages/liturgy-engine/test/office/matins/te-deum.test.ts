// *Te Deum* de Matines (docs/office.md, 5.6 ; CR n. 237-239), sans base.
import { describe, expect, test } from 'vitest';
import { getLastLesson, isTeDeumSaid } from '../../../src/office/matins/te-deum.ts';
import { createTestMatins, type TestMatins } from '../../support/matins.ts';

const isSaid = (input: TestMatins): boolean => isTeDeumSaid(createTestMatins(input));

const weekday = (file: string, title = 'Feria III ficta') => ({ file, title }) as const;
const sunday = (file: string, title = 'Dominica ficta Semiduplex') =>
  ({ file, title, dayOfWeek: 0 }) as const;

describe('*Te Deum* dit (n. 237)', () => {
  test.each<[string, TestMatins]>([
    ['une fête', {}],
    ['un dimanche', { day: sunday('Tempora/Pent06-0'), rank: 5 }],
    ['une férie du temps pascal', { day: weekday('Tempora/Pasc2-2'), rank: 1 }],
    ['une férie du temps de Noël', { day: weekday('Tempora/Nat03'), rank: 1 }],
    [
      'une férie dont la règle le demande',
      { day: weekday('Tempora/Epi1-2'), rank: 1, rule: 'Feria Te Deum' },
    ],
    ['une fête du temps en semaine', { day: weekday('Tempora/Pent01-2', 'Die III ficta'), rank: 6 }],
    ['le samedi de la Vierge', { day: weekday('Commune/C10', 'Sanctæ Mariæ Sabbato'), rank: 1.3 }],
    [
      'une fête locale dont le fichier porte un nom du Carême',
      { day: { file: 'Sancti/aliquibus locis/Quad4-5-Ficta' } },
    ],
    ['une vigile dont la règle le demande', { day: { title: 'In Vigilia ficta' }, rule: 'Feria Te Deum' }],
  ])('%s', (_, input) => {
    expect(isSaid(input)).toBe(true);
  });
});

describe('*Te Deum* omis (n. 238)', () => {
  test.each<[string, TestMatins]>([
    ['une férie de l’année', { day: weekday('Tempora/Pent06-2'), rank: 1 }],
    ['une férie au rang d’une IIe classe', { day: weekday('Tempora/Pent16-3'), rank: 5 }],
    ['un dimanche de l’Avent', { day: sunday('Tempora/Adv2-0'), rank: 6 }],
    ['un dimanche de la Septuagésime', { day: sunday('Tempora/Quadp1-0'), rank: 5 }],
    ['un jour du Carême, même au plus haut rang', { day: weekday('Tempora/Quad6-4r'), rank: 7 }],
    ['une vigile du sanctoral', { day: { title: 'In Vigilia ficta' } }],
    ['une vigile de Ire classe', { day: { title: 'In Vigilia ficta' }, rank: 6.9 }],
    ['une vigile un dimanche', { day: { title: 'In Vigilia ficta', dayOfWeek: 0 } }],
    ['l’office des défunts', { day: { commune: { type: 'ex', file: 'Commune/C9' } }, rank: 7 }],
    ['une règle qui l’ôte, même contre une autre', { rule: 'Feria Te Deum\nno Te Deum' }],
  ])('%s', (_, input) => {
    expect(isSaid(input)).toBe(false);
  });
});

test('dernière leçon : la 9e à trois nocturnes, la 3e sinon', () => {
  const rule = '9 lectiones';
  expect(getLastLesson(createTestMatins({ rank: 5, rule }))).toBe(9);
  expect(getLastLesson(createTestMatins({ rank: 3, rule }))).toBe(3);
  expect(getLastLesson(createTestMatins({ rank: 5 }))).toBe(3);
});
