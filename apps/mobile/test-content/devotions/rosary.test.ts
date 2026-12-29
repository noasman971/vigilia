// Chapelets avec les vrais textes. Le latin vient de la base publique (exigée). Le français vient de la bibliothèque
// privée, que ni la CI ni un clone n'ont : sans elle, ces tests se sautent. Aucun de ses textes n'est cité, même dans un
// échec : des places et des nombres seulement.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { completeDevotions, readPublicDevotions } from '../../src/companion/public-devotions.ts';
import { completeRosaries, readPublicRosaries } from '../../src/companion/public-rosaries.ts';
import { readDevotions, readRosaries, type Devotions, type Rosaries } from '../../src/companion/texts.ts';
import { createOpenContent } from '../../src/content/open-content.ts';
import { DECADES, MYSTERY_SERIES } from '../../src/devotions/rosary-steps.ts';
import type { Library, RosaryTexts } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { speakBeadStep } from '../../src/screens/rosary/companion-steps.ts';
import { readRosaryPrayer, splitRosary } from '../../src/screens/rosary/rosary-prayers.ts';
import { createNodeConnection } from '../../test/node-connection.ts';

const toPath = (relative: string) =>
  fileURLToPath(new URL(`../../../../content/${relative}`, import.meta.url));
const PUBLIC_PATH = toPath('build/public.sqlite');
const LIBRARY_PATH = toPath('private/bibliotheque.sqlite');
if (!existsSync(PUBLIC_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_PATH}. Lancez d'abord : npm run contenu`);
}
const connect = (path: string) => createNodeConnection(new DatabaseSync(path, { readOnly: true }));
const content = createOpenContent(connect(PUBLIC_PATH), 'public.sqlite');
afterAll(() => content.close());

/** Défauts d'un chapelet, tel que l'écran l'ouvre : une page qui n'a pas une prière, ou deux pages dites pareil. */
function listFaults({ rosaries }: Rosaries, devotions: Devotions, rosary: RosaryTexts | null): string[] {
  return rosaries.flatMap((written) =>
    Object.entries(splitRosary(written, devotions).series).flatMap(([series, { steps }]) =>
      steps.flatMap((step, rank) => {
        const place = `${written.id} ${series} ${rank}`;
        const before = steps[rank - 1];
        const isRepeated = before !== undefined && speakBeadStep(before) === speakBeadStep(step);
        const faults = isRepeated ? [`${place} : dit comme le pas d’avant`] : [];
        if (step.title.trim() === '') faults.push(`${place} : sans nom`);
        if (step.mystery !== null) return faults;
        if (step.prayers.length !== 1) return [...faults, `${place} : ${step.prayers.length} prières`];
        const { latin, french } = readRosaryPrayer(step.prayers[0]!, devotions, rosary);
        return `${latin}${french}`.trim() === '' ? [...faults, `${place} : sans texte`] : faults;
      }),
    ),
  );
}

const publicDevotions = readPublicDevotions(content.texts);

test('en latin, sans la bibliothèque : une prière à chaque pas, aucune absente', () => {
  expect(listFaults(readPublicRosaries(null, 'simple'), publicDevotions, null)).toEqual([]);
});

const hasLibrary = existsSync(LIBRARY_PATH);
if (!hasLibrary) console.info('Bibliothèque privée absente : les tests du chapelet en français sont sautés.');

describe.skipIf(!hasLibrary)('avec la bibliothèque privée', () => {
  let library: Library;
  let rosary: RosaryTexts;
  let devotions: Devotions;
  beforeAll(() => {
    library = createOpenLibrary(connect(LIBRARY_PATH), 'bibliotheque.sqlite');
    if (library.rosary === null) throw new Error('La bibliothèque privée n’a pas les textes du chapelet.');
    rosary = library.rosary;
    devotions = completeDevotions(readDevotions(library), publicDevotions);
  });
  afterAll(() => library.close());

  test.each(['simple', 'full'] as const)(
    'forme %s et autres chapelets : une prière à chaque pas, aucune absente, aucune dite pareil deux fois',
    (form) => {
      const rosaries = completeRosaries(readRosaries(library), readPublicRosaries(rosary, form));
      expect(listFaults(rosaries, devotions, rosary)).toEqual([]);
    },
  );

  test('vingt mystères, chacun avec son nom, son passage, sa référence et sa méditation', () => {
    const { mysteries } = completeRosaries(readRosaries(library), readPublicRosaries(rosary, 'simple'));
    for (const series of MYSTERY_SERIES) {
      for (const decade of DECADES) {
        const { name, passage, reference, paragraphs } = mysteries[series]![decade - 1]!;
        const isWhole = [name !== '', passage.length > 0, reference !== '', paragraphs.length > 1];
        expect(isWhole, `${series} ${decade}`).toEqual([true, true, true, true]);
      }
    }
  });

  test('si le document « rosaries » est là, les quinze mystères ont leur fruit, et les lumineux aucun', ({
    skip,
  }) => {
    const document = readRosaries(library);
    if (document === null) return skip('Le document « rosaries » n’est pas dans la bibliothèque.');
    const { mysteries } = completeRosaries(document, readPublicRosaries(rosary, 'simple'));
    const countFruits = MYSTERY_SERIES.map(
      (series) => mysteries[series]!.filter(({ fruit }) => fruit !== '').length,
    );
    expect(countFruits).toEqual([5, 5, 5, 0]);
  });
});
