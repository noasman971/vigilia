// Œuvre nommée sous un extrait de la Chaîne d'or : son nom doit y être.
import { expect, test } from 'vitest';
import { createChapterCheck } from '../../src/links/named-chapter.ts';
import { readNamedWork } from '../../src/links/named-work.ts';

const AUGUSTINE = 'Saint Augustin';
const CHRYSOSTOM = 'Saint Jean Chrysostome';

test.each([
  [AUGUSTINE, 'Cité de Dieu, 20, 21.', 'cite-de-dieu 20.21'],
  [AUGUSTINE, 'Cité de Dieu, liv. 5, chap. 6.', 'cite-de-dieu 5.6'],
  [AUGUSTINE, 'de la Cité de Dieu, 21, 19', 'cite-de-dieu 21.19'],
  [AUGUSTINE, 'Cité de Dieu, liv. IX, chap. 20.', 'cite-de-dieu 9.20'],
  [AUGUSTINE, 'de la Trin., 8, 7.', 'de-la-trinite 8.7'],
  [AUGUSTINE, 'Liv. 1 de la Trinité, chap. 8 et 13.', 'de-la-trinite 1.8'],
  [AUGUSTINE, 'Confess., 10, 23', 'confessions 10.23'],
  [CHRYSOSTOM, 'hom. 31 sur S. Matth.', 'homelies-sur-matthieu 1.31'],
  [CHRYSOSTOM, 'homel. 14. sur S. Matth.', 'homelies-sur-matthieu 1.14'],
  ['Saint Basile', 'hom. 9 sur l’hexam.', 'hexaemeron 1.9'],
  // Un seul nombre : le livre, ou le chapitre ? Le livre de l'app seulement.
  [AUGUSTINE, 'Cité de Dieu, 19.', 'cite-de-dieu null'],
])('%s, « %s »', (author, work, expected) => {
  const named = readNamedWork(author, work);
  expect(`${named?.book ?? ''} ${String(named?.chapter)}`).toBe(expected);
});

test.each([
  // L'auteur sans l'œuvre, ou une autre œuvre du même auteur.
  [AUGUSTINE, ''],
  [AUGUSTINE, 'comme précéd.'],
  [AUGUSTINE, 'Traité 12 sur S. Jean.'],
  [AUGUSTINE, 'contre Fauste, 23, 7.'],
  [CHRYSOSTOM, 'hom. 31 sur S. Jean.'],
  // L'œuvre d'un autre.
  ['Saint Jérôme', 'Cité de Dieu, 20, 21.'],
])('%s, « %s » : rien', (author, work) => expect(readNamedWork(author, work)).toBeNull());

test('un chapitre bien moins proche qu’un autre n’est pas le bon', () => {
  const isFrom = createChapterCheck(
    new Map([
      ['1.1', 'Le jardinier arrose les tulipes violettes sous la lanterne.'],
      ['1.2', 'Trois marmottes dansent derrière le vieux moulin enneigé.'],
      ['1.3', 'Un cordonnier siffle devant la fontaine gelée du village.'],
    ]),
  );
  expect(isFrom('Les tulipes que ce jardinier arrose', '1.1')).toBe(true);
  expect(isFrom('Les tulipes que ce jardinier arrose', '1.2')).toBe(false);
  expect(isFrom('Les tulipes que ce jardinier arrose', '9.9')).toBe(false);
});
