// Balisage (@vigilia/text-markup) sur la base publique : propres composés de chaque messe de 2026 et
// Ordo de la messe. Rien de perdu, rien d'ôté sans être nommé, aucune marque montrée comme du texte.
// « 0 texte perdu » ne dit pas qu'un mot n'est pas rangé à tort dans une marque : c'est la liste fermée
// des marques qui le voit. Aucun texte ici : des signes et des comptes.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  convertDayOfYearToDate,
  countDaysInYear,
  parseEngineSettings,
  planMass,
} from '@vigilia/liturgy-engine';
import {
  INLINE_RUBRIC,
  isCrossedWord,
  parseMarkup,
  rawOf,
  type Block,
  type MarkupContext,
  type Piece,
} from '@vigilia/text-markup';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}
const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());

/** Un texte, son contexte et ses blocs. */
interface ParsedText {
  readonly source: string;
  readonly blocks: readonly Block[];
}

const parseText = (source: string, context: MarkupContext): ParsedText => ({
  source,
  blocks: parseMarkup(source, context),
});

/** Propres de chaque messe d'une année : parenthèses dites, sauf dans les parties ajoutées. */
function listPropers(year: number): ParsedText[] {
  const data = readCalendarData(database.rows);
  const texts = createTextLookup(database.rows);
  const settings = parseEngineSettings({ policy: 'current' });
  const propers: ParsedText[] = [];
  for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear++) {
    const plan = planMass(convertDayOfYearToDate(year, dayOfYear), data, settings);
    for (const { massNumber } of plan.masses) {
      const { sections, prelude, postMissam } = composeMass(plan, massNumber, data, texts, settings);
      for (const { section, text } of sections)
        propers.push(parseText(text, { domain: 'missa', parentheses: 'said', section }));
      for (const part of [prelude, postMissam])
        if (part !== null) propers.push(parseText(part.text, { domain: 'missa', parentheses: 'rubric' }));
    }
  }
  return propers;
}

/** Textes latins de la base ; `condition` : clause SQL. */
const listStoredTexts = (condition: string) =>
  database.rows
    .all(`SELECT domain, content FROM texts WHERE language = 'la' AND ${condition}`)
    .map((row) => ({ domain: row['domain'] as MarkupContext['domain'], content: String(row['content']) }));

const CORPORA: Record<'propres de 2026' | 'Ordo', ParsedText[]> = { 'propres de 2026': [], Ordo: [] };
beforeAll(() => {
  CORPORA['propres de 2026'] = listPropers(2026);
  CORPORA.Ordo = listStoredTexts("domain = 'missa' AND file LIKE 'Ordo/%'").map(({ content }) =>
    parseText(content, { domain: 'missa', parentheses: 'rubric' }),
  );
}, 120_000);

const listBlocks = (texts: readonly ParsedText[]) => texts.flatMap(({ blocks }) => blocks);
const listPieces = (texts: readonly ParsedText[]) => listBlocks(texts).flatMap(({ pieces }) => pieces);
const countLetters = (text: string) => text.match(/\p{L}/gu)?.length ?? 0;
const isEntity = (raw: string) => /^&(?:#\d+|\w+);$/.test(raw);

/** Marques qui contiennent une lettre, hors jetons et textes absents, dont la ligne entière est une marque. */
const LETTER_MARKS = {
  'propres de 2026': [
    'prefix Ant.',
    'prefix C.',
    'prefix D.',
    'prefix M.',
    'prefix O.',
    'prefix R.',
    'prefix S.',
    'prefix V.',
    'prefix r.',
    'prefix v.',
    'wait wait10',
    'wait wait16',
    'wait wait5',
  ],
  Ordo: [
    'prefix !&AgnusHook',
    'prefix !*&CheckBlessing',
    'prefix !*&CheckPax',
    'prefix !*&CheckQuiDixisti',
    'prefix !*&CheckUltimaEv',
    'prefix !*&Credo',
    'prefix !*&GloriaM',
    'prefix !*&Introibo',
    'prefix !*&placeattibi',
    'prefix !*D',
    'prefix !*R',
    'prefix !*RnD',
    'prefix !*S',
    'prefix !*SnD',
    'prefix !*nD',
    'prefix Ant.',
    'prefix D.',
    'prefix M.',
    'prefix O.',
    'prefix Ps.',
    'prefix R.',
    'prefix S.',
    'prefix V.',
    'prefix r.',
    'prefix v.',
    'wait wait10',
    'wait wait16',
    'wait wait5',
  ],
};

/** Signe qui n'a pas de sens pour un lecteur : une marque que l'analyseur n'a pas reconnue. */
const UNREAD_MARK = /[~`_$&#{}<>|%@⟦⟧\\^=+]|;;|wait\d|\/:|:\//u;

/** Seules différences permises entre le texte reçu et le texte montré. */
const isAllowedSubstitution = (kind: Piece['kind'], raw: string, shown: string): boolean =>
  isEntity(raw) ||
  (raw === '\n' && shown === ' ') ||
  (raw === '§' && shown === '†') ||
  (kind === 'verseNumber' && raw.trim().replace(/[()]/g, '') === shown);

describe.each(['propres de 2026', 'Ordo'] as const)('%s', (name) => {
  test('la suite des `raw` redonne le texte reçu', () => {
    const texts = CORPORA[name];
    expect(texts.length).toBeGreaterThan(name === 'Ordo' ? 100 : 3_650);
    for (const { source, blocks } of texts) expect(rawOf(blocks)).toBe(source);
  });

  test('marques qui contiennent une lettre : liste fermée', () => {
    const marks = new Set<string>();
    for (const { kind, pieces } of listBlocks(CORPORA[name])) {
      if (kind === 'token' || kind === 'missing') continue;
      for (const piece of pieces)
        if (piece.kind === 'mark' && countLetters(piece.raw) > 0)
          marks.add(`${piece.mark} ${piece.raw.trim()}`);
    }
    expect([...marks].sort()).toEqual(LETTER_MARKS[name]);
  });

  test('chaque lettre reçue est montrée, ou dans une marque, un nom ou un signe', () => {
    let received = 0;
    let shown = 0;
    let setAside = 0;
    let addedByEntities = 0;
    for (const { source } of CORPORA[name]) received += countLetters(source);
    for (const piece of listPieces(CORPORA[name])) {
      if (!('text' in piece)) setAside += countLetters(piece.raw);
      else shown += countLetters(piece.text);
      // « &#509; » n'a pas de lettre et en montre une ; « &Alpha; » en a cinq.
      if ('text' in piece && isEntity(piece.raw))
        addedByEntities += countLetters(piece.text) - countLetters(piece.raw);
    }
    expect(shown).toBeGreaterThan(setAside);
    expect(shown + setAside - addedByEntities).toBe(received);
  });

  test('aucune marque de la base dans un texte montré', () => {
    const suspects = listPieces(CORPORA[name])
      .filter((piece) => 'text' in piece)
      .filter((piece) => UNREAD_MARK.test(piece.text))
      .map((piece) => piece.text);
    expect(suspects).toEqual([]);
  });

  test('autant de jetons que de lignes en « $ » ou « & »', () => {
    const isTokenLine = (line: string) => /^\s*[$&]/.test(line) && !/^\s*&(?:#\d+|\w+);/.test(line);
    const lines = CORPORA[name].flatMap(({ source }) => source.split('\n')).filter(isTokenLine);
    const tokens = listBlocks(CORPORA[name]).filter(
      ({ token }) => token?.sigil === '$' || token?.sigil === '&',
    );
    expect(lines.length).toBeGreaterThan(50);
    expect(tokens.length).toBe(lines.length);
  });

  test('aucune substitution hors de celles qui sont permises', () => {
    const unexpected = listPieces(CORPORA[name])
      .filter((piece) => 'text' in piece)
      .filter(({ kind, raw, text }) => text !== raw && !isAllowedSubstitution(kind, raw, text));
    expect(unexpected).toEqual([]);
  });
});

test('convention « <<…>> » : le moteur écrit celle que l’analyseur lit', () => {
  const texts = CORPORA['propres de 2026'].filter(({ source }) => source.includes(INLINE_RUBRIC.open));
  expect(texts.length).toBeGreaterThan(0);
  for (const { source, blocks } of texts) {
    const opened = source.split(INLINE_RUBRIC.open).length - 1;
    const isOpening = (piece: Piece) => piece.kind === 'mark' && piece.raw === INLINE_RUBRIC.open;
    expect(blocks.flatMap(({ pieces }) => pieces).filter(isOpening)).toHaveLength(opened);
  }
});

test('toute la base latine, office compris : rien de perdu', () => {
  for (const { domain, content } of listStoredTexts('1 = 1'))
    for (const parentheses of ['said', 'rubric'] as const)
      expect(rawOf(parseMarkup(content, { domain, parentheses }))).toBe(content);
}, 120_000);

test('croix dans un mot : la liste du lecteur d’écran couvre toute la base latine', () => {
  const contents = listStoredTexts('1 = 1').map(({ content }) => content);
  const words = new Set(contents.flatMap((content) => content.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []));
  const unknown = new Set<string>();
  for (const content of contents)
    for (const [, left, right] of content.matchAll(/([\p{L}\p{M}]+) \+{1,3} (?=([\p{L}\p{M}]+))/gu))
      // Le mot joint existe ailleurs dans la base : la croix coupait donc un mot.
      if (words.has(`${left}${right}`.toLowerCase()) && !isCrossedWord(left!, right!))
        unknown.add(`${left} + ${right}`);
  expect([...unknown]).toEqual([]);
}, 120_000);
