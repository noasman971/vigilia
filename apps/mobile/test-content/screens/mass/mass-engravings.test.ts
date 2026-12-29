// Gravures dans les messes de 2026, sur la base publique : elles n'ôtent ni ne déplacent aucun texte, et ne se posent
// jamais dans une prière. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { afterAll, describe, expect, test } from 'vitest';
import {
  convertDayOfYearToDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  type ComposedOrdinary,
  type MassPartKey,
} from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { NO_MASS_WORDS } from '../../../src/companion/mass-words.ts';
import type { GravureName } from '../../../src/gravures/gravure-names.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { joinRuns } from '../../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import {
  buildMassBlocks,
  type MassBlocksOptions,
  type MassScreenBlock,
} from '../../../src/screens/mass/mass-blocks.ts';
import { readMassContent } from '../../../src/screens/mass/mass-content.ts';
import type { MassPage } from '../../../src/screens/mass/mass-page.ts';
import { createNodeConnection } from '../../../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

type Screen = ReturnType<typeof buildMassBlocks>;
type Entry = {
  readonly name: string;
  readonly page: MassPage;
  readonly composed: ComposedOrdinary;
  readonly drawn: Screen;
  readonly plain: Screen;
};

const DATES = Array.from({ length: 365 }, (_, index) =>
  formatCivilDate(convertDayOfYearToDate(2026, index + 1)),
);
const listEntries = (settings = DEFAULT_SETTINGS): readonly Entry[] =>
  DATES.flatMap((date) =>
    engine.plan(date).masses.map(({ massNumber }) => {
      const request = { requestedDate: date, isToday: true, date, massNumber };
      const mass = readMassContent({ ...content, engine }, request, settings);
      if (mass.status !== 'ready') throw new Error(`${date}, messe ${massNumber} : page non prête.`);
      const options: MassBlocksOptions = {
        heading: mass.heading,
        page: mass.page,
        keepsPreviousVersion: false,
        companion: {
          ...{ anchors: mass.companionAnchors, words: NO_MASS_WORDS },
          settings: { ...settings, bishopFrench: null },
        },
      };
      return {
        ...{ name: `${date}, messe ${massNumber}`, page: mass.page },
        composed: engine.ordinary(date, massNumber),
        drawn: buildMassBlocks({ ...options, showEngravings: true }),
        plain: buildMassBlocks({ ...options, showEngravings: false }),
      };
    }),
  );
const YEAR = listEntries();

const SAID_KINDS: ReadonlySet<MassScreenBlock['kind']> = new Set([
  ...(['text', 'dropCap', 'signed', 'stanza', 'consecration'] as const),
]);
const readText = (block: MassScreenBlock | undefined): string => {
  if (block === undefined) return '';
  if ('runs' in block) return joinRuns(block.runs);
  return block.kind === 'stanza' ? block.lines.map(({ runs }) => joinRuns(runs)).join(' ') : '';
};
const isSaid = (block: MassScreenBlock) => SAID_KINDS.has(block.kind);

/** Chaque gravure, le bloc d'avant, et la prière qui la suit. */
const listEngravings = ({ drawn: { blocks } }: Entry) =>
  blocks.flatMap((block, rank) =>
    block.kind === 'engraving'
      ? [{ block, before: blocks[rank - 1], prayer: blocks.slice(rank).find(isSaid) }]
      : [],
  );

/** Premiers mots de la prière que chaque gravure précède ; un évangéliste ouvre l'évangile, quel qu'il soit. */
const OPENINGS: Partial<Readonly<Record<GravureName, RegExp>>> = {
  'f-michel': /^Benedícite, pater/,
  'm-nativite': /^Glória in excélsis Deo/,
  'm-crucifiement': /^Te ígitur, clementíssime Pater/,
  'f-toussaint': /^Communicántes[, ]/,
  calice: /^Símili modo/,
  defunts: /^Meménto étiam, Dómine/,
  'f-dieu': /^Quod ore súmpsimus/,
};

/** Livre de l'évangile, tel que la base l'écrit : « Joann », « Joannes », et « Joh » le 2e lundi de Carême. */
const EVANGELISTS: readonly (readonly [reference: RegExp, gravure: GravureName])[] = [
  [/^!Matt/m, 'ev-mt'],
  [/^!Marc/m, 'ev-mc'],
  [/^!Luc/m, 'ev-lc'],
  [/^!Jo(?:ann|h)/m, 'ev-jn'],
];
function findReader({ parts }: ComposedOrdinary, key: MassPartKey) {
  const text = parts
    .filter((part) => part.key === key)
    .flatMap(({ blocks }) => blocks.flatMap(({ items }) => items))
    .map((item) => (item.kind === 'text' ? item.text : ''))
    .join('\n');
  return EVANGELISTS.find(([reference]) => reference.test(text))?.[1];
}

/** Gravures d'une messe, d'après ce que le moteur y dit. Un texte continu n'en a aucune. */
function listExpected({ composed }: Entry): string[] {
  if (composed.isFullText) return [];
  const listIf = (key: MassPartKey, gravure: GravureName | undefined) =>
    composed.parts.some((part) => part.key === key && part.omission === null) ? [`${key} ${gravure}`] : [];
  return [
    ...listIf('incensation', 'f-michel'),
    ...listIf('gloria', 'm-nativite'),
    ...listIf('gospel', findReader(composed, 'gospel')),
    ...['canon m-crucifiement', 'canon f-toussaint', 'canon calice', 'canon defunts'],
    'communion-preparation f-dieu',
    ...listIf('last-gospel', findReader(composed, 'last-gospel')),
  ];
}

describe('gravures des messes de 2026', { timeout: 60_000 }, () => {
  test('le texte est le même avec et sans elles, bloc à bloc ; aucun repère ne bouge', () => {
    expect(YEAR.length).toBe(374);
    const strip = (blocks: readonly MassScreenBlock[]) =>
      blocks.map((block) => ('spaceBefore' in block ? { ...block, spaceBefore: 0 } : block));
    for (const { name, page, drawn, plain } of YEAR) {
      const texts = drawn.blocks.filter(({ kind }) => kind !== 'engraving');
      expect(strip(texts), name).toEqual(strip(plain.blocks));
      expect(drawn.marks, name).toEqual(plain.marks);
      expect(new Set(drawn.blocks.map(({ id }) => id)).size, name).toBe(drawn.blocks.length);
      // Et tout le texte de la page y est, dans son ordre.
      const known = new Set(page.blocks.map(({ id }) => id));
      expect(
        texts.flatMap(({ id }) => (known.has(id) ? [id] : [])),
        name,
      ).toEqual(page.blocks.map(({ id }) => id));
    }
  });

  test('aucune n’est au milieu d’une prière : une phrase finie avant elle, une prière entière après', () => {
    for (const entry of YEAR) {
      for (const { block, before, prayer } of listEngravings(entry)) {
        const place = `${entry.name}, ${block.id}`;
        const isAfterText = before !== undefined && (isSaid(before) || before.kind === 'rubric');
        if (isAfterText) expect(readText(before), place).toMatch(/[.!?]\s*$/);
        else expect(['partTitle', 'omission', 'caption'], place).toContain(before?.kind);
        expect(prayer?.partId, place).toBe(block.partId);
        const opening = OPENINGS[block.gravure];
        if (opening === undefined) expect(before?.kind, place).toBe('partTitle');
        else expect(readText(prayer), place).toMatch(opening);
      }
    }
  });

  test('le calice vient après l’adoration de l’Hostie, jamais entre les paroles et elle', () => {
    for (const entry of YEAR.filter(({ composed }) => !composed.isFullText)) {
      const chalice = listEngravings(entry).find(({ block }) => block.gravure === 'calice');
      expect(readText(chalice?.before), entry.name).toMatch(/^Quibus verbis prolatis, statim Hostiam/);
    }
  });

  test('chaque messe a les siennes, selon ses parties ; l’évangéliste est celui de l’évangile lu', () => {
    const differences = YEAR.flatMap((entry) => {
      const found = listEngravings(entry).map(({ block }) => `${block.partId} ${block.gravure}`);
      const expected = listExpected(entry);
      return isDeepStrictEqual(found, expected) ? [] : [{ name: entry.name, found, expected }];
    });
    expect(differences).toEqual([]);
  });

  test('sans rubriques, chacune reste devant sa prière', () => {
    for (const entry of listEntries({ ...DEFAULT_SETTINGS, showRubrics: false })) {
      for (const { block, before, prayer } of listEngravings(entry)) {
        const opening = OPENINGS[block.gravure];
        if (opening !== undefined) expect(readText(prayer), `${entry.name}, ${block.id}`).toMatch(opening);
        if (block.gravure === 'calice') expect(before?.kind, entry.name).toBe('consecration');
      }
    }
  });
});
