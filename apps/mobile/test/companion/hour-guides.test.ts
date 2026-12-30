// Explications des heures : rendues telles quelles, ou refusées en entier. Une page à trous ferait croire à un texte complet.
import { describe, expect, it } from 'vitest';
import { hourGuidesSchema } from '@vigilia/content-schema';
import { readHourGuides } from '../../src/companion/hour-guides.ts';
import type { Library } from '../../src/library/library-types.ts';
import { createHourGuides } from './hour-guides-document.ts';

const open = (document: unknown): Library => ({
  ...{ bibles: [], books: [], readChapter: () => [], rosary: null },
  readDocument: (name) => (name === 'office/hours' ? document : null),
  ...{ rows: { all: () => [] }, close: () => undefined },
});
/** Le document, avec un champ changé. */
function alter(change: (guides: ReturnType<typeof copy>) => void): unknown {
  const guides = copy();
  change(guides);
  return guides;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- un document abîmé n'a plus de type.
const copy = () => JSON.parse(JSON.stringify(createHourGuides())) as any;

describe('explications des heures', () => {
  it('un document entier est rendu tel quel, et le constructeur l’accepte aussi', () => {
    expect(readHourGuides(open(createHourGuides()))).toEqual(createHourGuides());
    expect(hourGuidesSchema.safeParse(createHourGuides()).success).toBe(true);
  });

  it('sans bibliothèque, ou sans ce document : rien', () => {
    expect(readHourGuides(null)).toBeNull();
    expect(readHourGuides(open(null))).toBeNull();
  });

  it.each<[string, (guides: ReturnType<typeof copy>) => void]>([
    ['une heure ôtée', ({ hours }) => delete hours.none],
    ['une accroche vide', ({ hours }) => (hours.sext.hook = ' ')],
    ['une liste vide', ({ hours }) => (hours.lauds.prayed = [])],
    ['une citation sans nom', ({ hours }) => delete hours.terce.father.name],
    ['un verset sans numéro', ({ hours }) => delete hours.prime.verses[0].verse],
    ['un verset à zéro', ({ general }) => (general.verses[0].verse = 0)],
    ['la mention ôtée', ({ sources }) => delete sources.text],
    ['une page générale vide', ({ general }) => (general.paragraphs = [])],
  ])('%s : refusé par l’app comme par le constructeur', (_name, change) => {
    const damaged = alter(change);
    expect(readHourGuides(open(damaged))).toBeNull();
    expect(hourGuidesSchema.safeParse(damaged).success).toBe(false);
  });
});
