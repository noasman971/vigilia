// Chapelet avec les vrais textes. Le latin vient de la base publique (content/build/public.sqlite, exigée). Le français
// vient de la bibliothèque privée (content/private/bibliotheque.sqlite), que la CI n'a pas : sans elle, ces tests se
// sautent. Aucun de ses textes n'est cité ici, ni dans un message d'échec.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createOpenContent } from '../../src/content/open-content.ts';
import type { RosaryFormId } from '../../src/devotions/rosary-forms.ts';
import { DECADES, MYSTERY_SERIES, ROSARY_STEPS } from '../../src/devotions/rosary-steps.ts';
import type { RosaryTexts } from '../../src/library/library-types.ts';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import {
  buildMeditation,
  buildStepPassages,
  findMysteryText,
  type StepSources,
} from '../../src/screens/rosary/rosary-text.ts';
import { describeRosaryStep, speakMystery } from '../../src/screens/rosary/rosary-words.ts';
import { createNodeConnection } from '../../test/node-connection.ts';

const toPath = (relative: string) =>
  fileURLToPath(new URL(`../../../../content/${relative}`, import.meta.url));
const PUBLIC_DATABASE_PATH = toPath('build/public.sqlite');
const LIBRARY_PATH = toPath('private/bibliotheque.sqlite');
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const connect = (path: string) => createNodeConnection(new DatabaseSync(path, { readOnly: true }));
const content = createOpenContent(connect(PUBLIC_DATABASE_PATH), 'public.sqlite');
afterAll(() => content.close());

const LANGUAGES = ['latin', 'french', 'both'] as const;
type Language = (typeof LANGUAGES)[number];

const prepare = (rosary: RosaryTexts | null, language: Language = 'both'): StepSources => ({
  texts: content.texts,
  settings: DEFAULT_SETTINGS,
  voice: { language, rosary },
  series: 'joyful',
});
/** Prières de chaque pas d'une forme, avec le rang du pas. */
const listPassages = (form: RosaryFormId, sources: StepSources) =>
  ROSARY_STEPS[form].flatMap((step, rank) =>
    step.kind === 'prayer'
      ? buildStepPassages(step, sources).map((passage) => ({
          ...passage,
          place: `${form} ${rank} ${passage.key}`,
        }))
      : [],
  );

describe('en latin, avec la base publique', () => {
  test('chaque prière est dans la base : aucun texte absent', () => {
    for (const { latin, place } of listPassages('latin', prepare(null))) {
      expect(latin.length, place).toBeGreaterThan(0);
      expect(
        latin.map(({ kind }) => kind),
        place,
      ).not.toContain('missing');
    }
  });

  test('le signe de la croix est bien la ligne lue dans l’ordinaire, et elle seule', () => {
    const [cross] = listPassages('latin', prepare(null));
    expect(cross?.latin).toHaveLength(1);
    expect(cross?.spoken).toMatch(/^In nómine Patris.*Sancti\. Amen\.$/);
  });
});

const hasLibrary = existsSync(LIBRARY_PATH);
if (!hasLibrary) console.info('Bibliothèque privée absente : les tests du chapelet en français sont sautés.');

describe.skipIf(!hasLibrary)('en français, avec la bibliothèque privée', () => {
  /** Ouverte au premier test : `describe` s'exécute même sauté. */
  let texts: RosaryTexts | null = null;
  const readRosary = (): RosaryTexts => {
    if (texts !== null) return texts;
    const library = createOpenLibrary(connect(LIBRARY_PATH), 'bibliotheque.sqlite');
    texts = library.rosary;
    library.close();
    if (texts === null) throw new Error('La bibliothèque privée n’a pas les textes du chapelet.');
    return texts;
  };
  const isFilled = (words: string) => words.trim() !== '';

  test.each(['simple', 'full', 'mercy'] as const)('%s : aucune prière vide, dans aucune langue', (form) => {
    for (const language of LANGUAGES) {
      for (const { latin, french, spoken, place } of listPassages(form, prepare(readRosary(), language))) {
        expect(latin.length + french.length, `${place}, ${language}`).toBeGreaterThan(0);
        expect(isFilled(spoken), `${place}, ${language}`).toBe(true);
        // Le latin caché, le français est toujours là.
        if (language !== 'latin') expect(french.length, `${place}, ${language}`).toBeGreaterThan(0);
      }
    }
  });

  test('vingt mystères, chacun avec son passage, sa référence, sa méditation et sa grâce', () => {
    for (const series of MYSTERY_SERIES) {
      for (const decade of DECADES) {
        const mystery = findMysteryText({ ...prepare(readRosary()), series }, decade)!;
        const { passage, reference, paragraphs } = buildMeditation(mystery);
        const isWhole = [
          passage.length > 0,
          isFilled(reference),
          paragraphs.length > 1,
          isFilled(mystery.grace),
        ];
        expect(isWhole, `${series} ${decade}`).toEqual([true, true, true, true]);
      }
    }
  });

  test('chaque pas se nomme, et deux pas qui se suivent ne se disent jamais pareil', () => {
    for (const form of ['simple', 'full', 'mercy'] as const) {
      for (const language of LANGUAGES) {
        const { voice } = prepare(readRosary(), language);
        const spoken = ROSARY_STEPS[form].map((step) =>
          step.kind === 'mystery'
            ? speakMystery(step, 'joyful')
            : describeRosaryStep(step, form === 'mercy' ? null : 'joyful', voice).spoken,
        );
        const silent = spoken.flatMap((words, rank) => (/^\s*(,|$)/.test(words) ? [rank] : []));
        const repeated = spoken.flatMap((words, rank) => (words === spoken[rank - 1] ? [rank] : []));
        expect({ silent, repeated }, `${form}, ${language}`).toEqual({ silent: [], repeated: [] });
      }
    }
  });
});
