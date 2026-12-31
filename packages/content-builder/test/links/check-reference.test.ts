// Contrôle des références : il écarte, il ne corrige ni ne devine. Bible et phrases inventées.
import { describe, expect, test } from 'vitest';
import { readReferences } from '@vigilia/text-markup';
import { checkReference } from '../../src/links/check-reference.ts';
import { makeBibleIndex } from './link-fixtures.ts';

const bible = makeBibleIndex();
const check = (text: string) => {
  const [reference] = readReferences(text).read;
  if (reference === undefined) throw new Error('aucune référence');
  return checkReference(text, reference, bible);
};

describe('une référence juste reste', () => {
  test.each([
    'Il dit : « Le jardinier arrose les tulipes violettes » (Matth. V, 3).',
    // Un ou deux versets plus loin, selon l'édition.
    'Il dit : « Le jardinier arrose les tulipes violettes » (Matth. V, 5).',
    // Traduit autrement : des mots en commun suffisent.
    'Il dit : « Un jardinier mouillait ses tulipes au crépuscule » (Matth. V, 3).',
    // Sans citation, rien ne la contredit.
    'Cela se voit ailleurs (Matth. V, 3).',
    // Une citation sans mot que la Bible ait ne prouve rien.
    'Il dit : « Ouragan zinzolin » (Matth. V, 3).',
    // Le chapitre entier.
    'Il dit : « Le jardinier arrose les tulipes violettes » (Matth. V).',
  ])('%s', (text) => expect(check(text)).toBe('sure'));
});

describe('une référence mal imprimée est écartée', () => {
  test.each([
    // « II, 18 » pour « XI, 18 ».
    'Il dit : « Trois marmottes dansent derrière le vieux moulin » (Matth. II, 18).',
    // Un autre livre.
    'Il dit : « La girafe emprunte un parapluie rayé » (I Cor. VI, 2).',
    // Sans guillemets : la dernière phrase est ailleurs, presque mot pour mot.
    'Un mot. Trois marmottes dansent derrière le vieux moulin enneigé. (Matth. II, 18.)',
  ])('%s', (text) => expect(check(text)).toBe('contradicted'));

  test('un chapitre ou un verset qui n’existe pas', () => {
    expect(check('Un mot (Matth. V, 77).')).toBe('absent');
    expect(check('Un mot (Matth. LX, 3).')).toBe('absent');
  });
});
