// Les méditations du chapelet que le dépôt publie : rien que le titre, l'offrande et la méditation de chaque mystère. Les
// citations qu'elles contenaient restent dehors, « […] » à leur place : leur traduction n'est pas nommée.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '../../src/paths.ts';

type PublishedMystery = {
  readonly name: string;
  readonly fruit: string;
  readonly passage: readonly string[];
  readonly reference: string;
  readonly paragraphs: readonly string[];
};

const FILE = join(DEFAULT_CONTENT_PATHS.versionedLibraryTexts, 'meditations-chapelet', 'meditations.json');
const { parts } = JSON.parse(readFileSync(FILE, 'utf8')) as {
  parts: { rosaries: { mysteries: Record<string, PublishedMystery[]> } };
};
const all = Object.entries(parts.rosaries.mysteries).flatMap(([series, list]) =>
  list.map((mystery, rank) => ({ ...mystery, place: `${series} ${rank + 1}` })),
);

describe('méditations publiées', () => {
  test('rien d’autre dans le fichier, et cinq mystères par série', () => {
    expect(Object.keys(parts)).toEqual(['rosaries']);
    expect(Object.keys(parts.rosaries)).toEqual(['mysteries']);
    const { joyful, sorrowful, glorious, luminous } = parts.rosaries.mysteries;
    expect([joyful, sorrowful, glorious, luminous].map((list) => list?.length)).toEqual([5, 5, 5, 5]);
    expect(all).toHaveLength(20);
  });

  test('aucun passage de l’Écriture, aucun fruit : ils viennent d’autres textes', () => {
    const given = all.filter(
      ({ passage, reference, fruit }) => passage.length > 0 || reference !== '' || fruit !== '',
    );
    expect(given.map(({ place }) => place)).toEqual([]);
  });

  test('chaque mystère : un titre, l’offrande, la méditation', () => {
    const faulty = all.filter(
      ({ name, paragraphs }) =>
        name === '' ||
        paragraphs.length !== 2 ||
        !paragraphs[0]?.startsWith('Je vous offre, ô Vierge Bienheureuse') ||
        !paragraphs[1]?.endsWith('Amen.'),
    );
    expect(faulty.map(({ place }) => place)).toEqual([]);
  });

  test('aucune citation : entre guillemets, seulement « […] » ou un mot', () => {
    const quoted = all.flatMap(({ paragraphs, place }) =>
      [...paragraphs.join(' ').matchAll(/[«“"]([^»”"]*)[»”"]/gu)]
        .map(([, inner]) => inner?.trim() ?? '')
        .filter((inner) => inner !== '[…]' && inner.includes(' '))
        .map((inner) => `${place} : ${inner}`),
    );
    expect(quoted).toEqual([]);
  });
});
