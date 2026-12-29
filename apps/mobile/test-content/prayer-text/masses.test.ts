// Texte prié sur la base publique : la table des chasses connaît chaque caractère du latin, et les messes
// d'une année se mettent en page sans perdre un caractère. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import {
  convertDayOfYearToDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  type ComposedMass,
} from '@vigilia/liturgy-engine';
import { groupBlocks, parseMarkup, textOf, type Block } from '@vigilia/text-markup';
import { createOpenContent } from '../../src/content/open-content.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { buildDisplayBlocks, type DisplayBlock } from '../../src/prayer-text/display-blocks.ts';
import { FACES } from '../../src/prayer-text/font-metrics.generated.ts';
import { joinRuns, measureRuns } from '../../src/prayer-text/line-breaker.ts';
import { layoutDropCap, layoutHangingIndent, type ZonedLayout } from '../../src/prayer-text/zoned-layout.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { createNodeConnection } from '../../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());

const describeCharacter = (character: string) =>
  `${character} (U+${character.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')})`;

test('la table des chasses connaît chaque caractère du latin', { timeout: 60_000 }, () => {
  // Sans dessin (contrôles, césure conditionnelle, espace nulle), ou marques de Vigilia (⟦…⟧), jamais montrées.
  const invisible = /[\p{Cc}\u00ad\u200b⟦⟧]/u;
  const rows = content.rows.all("SELECT content FROM texts WHERE language = 'la'");
  const characters = new Set(rows.flatMap((row) => [...new Set(String(row.content))]));
  expect(characters.size).toBeGreaterThan(100);
  const missing = [...characters].filter(
    (character) => !invisible.test(character) && !(character in FACES.regular.advances) && character !== '✠',
  );
  expect(
    missing.map(describeCharacter),
    'Ajouter ces caractères à LETTERS ou à PUNCTUATION dans scripts/build-font-metrics.mjs, puis le relancer.',
  ).toEqual([]);
});

type Section = { readonly name: string; readonly blocks: readonly Block[] };

/** Textes d'une messe, analysés comme l'app le fera ; les jetons restent des jetons. */
function listSections({ prelude, sections, postMissam }: ComposedMass): Section[] {
  const added = [prelude, postMissam].flatMap((part) => (part === null ? [] : [part.text]));
  return [
    ...sections.map(({ section, text }) => ({
      name: section,
      blocks: parseMarkup(text, { domain: 'missa', parentheses: 'said', section }),
    })),
    ...added.map((text) => ({
      name: 'added',
      blocks: parseMarkup(text, { domain: 'missa', parentheses: 'rubric' }),
    })),
  ];
}

const listMasses = (year: number): ComposedMass[] => {
  const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
  return Array.from({ length: 365 }, (_, index) =>
    formatCivilDate(convertDayOfYearToDate(year, index + 1)),
  ).flatMap((date) => engine.plan(date).masses.map(({ massNumber }) => engine.mass(date, massNumber)));
};

const withoutSpaces = (text: string) => text.replace(/\s/gu, '');
/** Le signe se dessine sans le point de son abréviation (« ℟. »), comme dans la maquette. */
const withoutSignDots = (text: string) => withoutSpaces(text).replace(/([℣℟])\./gu, '$1');

/** Vide si les deux textes sont égaux ; sinon ce qui suit leur première différence, en court. */
function cutBeforeDifference(drawn: string, expected: string): string {
  if (drawn === expected) return '';
  const start = [...expected].findIndex((_character, index) => drawn[index] !== expected[index]);
  return `dessiné « ${drawn.slice(start, start + 30)} », reçu « ${expected.slice(start, start + 30)} »`;
}

/** Texte dessiné d'un bloc, sans son signe. */
function readDrawnText(block: DisplayBlock): string {
  if ('runs' in block) return `${block.kind === 'psalmVerse' ? block.number : ''}${joinRuns(block.runs)}`;
  if (block.kind === 'stanza') return block.lines.map(({ runs }) => joinRuns(runs)).join('');
  return block.kind === 'reference' || block.kind === 'heading' ? block.text : '';
}

/** Page étroite, page ordinaire, tablette. */
const PAGES = [
  { size: 18, lineHeight: 27, width: 250, density: 2, scale: 'normal' },
  { size: 20, lineHeight: 30, width: 328, density: 2.625, scale: 'normal' },
  { size: 23, lineHeight: 34.5, width: 608, density: 2, scale: 'normal' },
  { size: 28, lineHeight: 42, width: 310, density: 3, scale: 'large' },
] as const;

const readLayoutText = ({ headLines, tail }: ZonedLayout) =>
  joinRuns([...headLines.flatMap(({ runs }) => runs), ...tail]);

describe('messes de 2026', () => {
  const sections = listMasses(2026).flatMap(listSections);
  // « N. » : le nom du pape, qui se dessine à sa place, n'est pas dans le texte reçu.
  const settings = { ...DEFAULT_SETTINGS, popeName: { accusative: '', ablative: '' } };
  const displayed = sections.map(({ name, blocks }) => ({
    blocks,
    display: buildDisplayBlocks(
      { id: name, heading: null, isCanon: false, passages: [{ blocks, isProper: true }] },
      settings,
    ),
  }));

  test('chaque texte reçu est dessiné, dans l’ordre', { timeout: 120_000 }, () => {
    expect(displayed.length).toBeGreaterThan(3000);
    for (const { blocks, display } of displayed) {
      const received = groupBlocks(blocks).flatMap(({ paragraphs }) => paragraphs.flat());
      // « 21:2 » : la marge ne garde que « 2 ».
      const expected = received.map((block) =>
        block.kind === 'verse' ? textOf(block).replace(/^\d+:/, '') : textOf(block),
      );
      const drawn = withoutSpaces(display.map(readDrawnText).join(''));
      expect(cutBeforeDifference(drawn, withoutSignDots(expected.join('')))).toBe('');
    }
  });

  test('chaque lettrine a sa place, et ses lignes tiennent', { timeout: 120_000 }, () => {
    const caps = displayed.flatMap(({ display }) => display.filter((block) => block.kind === 'dropCap'));
    expect(caps.length).toBeGreaterThan(2000);
    for (const page of PAGES) {
      const lines = page.scale === 'large' ? 2 : 3;
      for (const { runs } of caps) {
        const layout = layoutDropCap(runs, lines, page);
        if (layout === null) throw new Error(`Lettrine sans place : ${joinRuns(runs).slice(0, 40)}`);
        const text = `${layout.initial}${readLayoutText(layout)}`;
        expect(withoutSpaces(text)).toBe(withoutSpaces(joinRuns(runs)));
        for (const { runs: line, width } of layout.headLines) {
          expect(measureRuns(line, FACES) * page.size).toBeLessThanOrEqual(width);
        }
      }
    }
  });

  test('chaque vers à alinéa pendant garde son texte', { timeout: 60_000 }, () => {
    const lines = displayed.flatMap(({ display }) =>
      display.flatMap((block) => (block.kind === 'stanza' ? block.lines : [])),
    );
    expect(lines.length).toBeGreaterThan(50);
    for (const { runs } of lines) {
      expect(readLayoutText(layoutHangingIndent(runs, PAGES[0]))).toBe(joinRuns(runs));
    }
  });
});
