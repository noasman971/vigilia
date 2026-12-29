// Texte final de l'ordinaire (npm run test:oracle) : ce que Divinum Officium affiche (`resolve_refs`,
// option --final-text), sur des jours types de 2026, face à deux textes :
//
// - la référence de la clé `missa.ordinary.text`, refaite en TypeScript depuis les sorties de l'oracle
//   (script, appels, prières, propres) : elle vaut ce que Divinum Officium affiche ;
// - les morceaux de `composeOrdinary` mis bout à bout : ce que l'app montre.
//
// Et l'écart de mise en page que ces textes cachent, car les blancs y sont réduits : la fin du Hanc igitur.
//
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import { composeOrdinary, parseCivilDate, parseEngineSettings, planMass } from '@vigilia/liturgy-engine';
import { expandReferenceOrdinary, normalizeOrdinaryText } from '../src/liturgy/compare-ordinary.ts';
import { describeEngineOrdinary } from '../src/liturgy/engine-ordinary.ts';
import { parseOracleLine, type ProperLine } from '../src/liturgy/oracle-line.ts';
import {
  createOrdinaryLineReader,
  type CallTexts,
  type OrdinaryMassTexts,
} from '../src/liturgy/ordinary-output.ts';
import { useOracle } from './support/oracle-process.ts';

/** Jours types : du, au, raison du choix, nombre de messes. */
const TYPICAL_DAYS: ReadonlyArray<readonly [from: string, to: string, reason: string, masses: number]> = [
  ['2026-01-06', '2026-01-06', 'Épiphanie : Communicantes propre', 1],
  ['2026-02-02', '2026-02-02', 'Chandeleur : [Prelude], Incipit omis', 1],
  ['2026-02-18', '2026-02-18', 'Cendres : [Prelude], ni Gloria ni Credo', 1],
  ['2026-02-28', '2026-02-28', 'samedi des Quatre-Temps : leçons avant la collecte, deux formes', 2],
  ['2026-03-22', '2026-03-23', 'temps de la Passion : psaume 42 omis', 2],
  ['2026-03-29', '2026-04-06', 'des Rameaux au lundi de Pâques', 10],
  ['2026-05-14', '2026-05-14', 'Ascension', 1],
  ['2026-05-24', '2026-05-24', 'Pentecôte : Hanc igitur propre', 1],
  ['2026-07-12', '2026-07-13', 'dimanche et férie après la Pentecôte', 2],
  ['2026-10-07', '2026-10-07', 'fête de la sainte Vierge', 1],
  ['2026-11-02', '2026-11-02', 'commémoraison des défunts', 3],
  ['2026-12-25', '2026-12-25', 'Noël', 3],
];

/** Marques qu'ôte l'affichage en tête de ligne : titres « # », « !! », rubriques « ! », initiales. */
function removeDisplayMarks(line: string): string {
  return line
    .trim()
    .replace(/^(?:!!!|!x!!|!x!|!!|!|#)/u, '')
    .replace(/^\s*r\.\s*(?=\S)/u, '')
    .replace(/(^|\{:.*?:\})\s*v\.\s*(?=\S)/u, '$1');
}

/**
 * Forme comparée, sans blancs ni parenthèses : l'affichage met chaque rubrique et chaque initiale entre
 * `<<…>>` (`setfont`), et joint les lignes à sa façon. La clé `missa.ordinary.text` les compare.
 */
const removeLayout = (text: string) => normalizeOrdinaryText(text).replace(/[()\s]/gu, '');

/** Texte affiché ; `resolve_refs` sépare des lignes par « <br/> ». */
const normalizeFinalText = (units: readonly string[]) =>
  removeLayout(units.join('\n').replace(/<br\/>/gu, '\n'));

const normalizeSourceText = (text: string) =>
  removeLayout(text.split('\n').map(removeDisplayMarks).join('\n'));

type TypicalMass = { mass: OrdinaryMassTexts; prayers: CallTexts; propers: ProperLine[] };

const DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente (${DATABASE_PATH}) : lance « npm run contenu:construire ».`);
}
const runOracle = useOracle();

/** Ordinaire (avec le texte affiché) et propres d'une suite de jours, une entrée par messe. */
async function readTypicalMasses(from: string, to: string): Promise<TypicalMass[]> {
  const ordinaryLines = await runOracle({ kind: 'ordinary', from, to, showsFinalText: true });
  const properLines = await runOracle({ kind: 'propers', from, to });
  const propers = properLines.map((line) => parseOracleLine(line, 'propers') as ProperLine);
  const reader = createOrdinaryLineReader();
  return ordinaryLines
    .map((line) => reader.readLine(line))
    .filter((mass) => mass !== null)
    .map((mass) => ({
      mass,
      prayers: reader.readPrayers(),
      propers: propers.filter(({ date, massNumber }) => date === mass.date && massNumber === mass.massNumber),
    }));
}

describe('texte final de l’ordinaire, jours types de 2026', () => {
  let opened: OpenedContentDatabase;
  let data: CalendarData;
  let texts: TextLookup;
  beforeAll(() => {
    opened = openContentDatabase(DATABASE_PATH);
    data = readCalendarData(opened.rows);
    texts = createTextLookup(opened.rows);
  });
  afterAll(() => opened.close());

  test.each(TYPICAL_DAYS)(
    '%s à %s (%s) : référence et morceaux égaux au texte affiché, %i messe(s)',
    async (from, to, _reason, massCount) => {
      const settings = parseEngineSettings({ policy: 'divinum-officium', overrides: {} });
      const masses = await readTypicalMasses(from, to);
      expect(masses).toHaveLength(massCount);
      for (const { mass, prayers, propers } of masses) {
        const label = `${mass.date}, messe ${mass.massNumber}`;
        const displayed = normalizeFinalText(mass.finalText ?? []);
        expect(displayed.length, label).toBeGreaterThan(10_000);
        const reference = normalizeSourceText(expandReferenceOrdinary(mass, prayers, propers));
        expect(reference === displayed, `référence : ${label}`).toBe(true);
        const { massNumber } = mass;
        const plan = planMass(parseCivilDate(mass.date), data, settings);
        const { text } = describeEngineOrdinary({ plan, massNumber, data, texts, settings }).texts;
        expect(normalizeSourceText(text) === displayed, `morceaux : ${label}`).toBe(true);
      }
    },
  );

  test.each([
    ['2026-10-07', 'sans insert : DO garde un retour à la ligne dans le Hanc igitur', [false, true]],
    ['2026-05-24', 'insert de la Pentecôte : DO joint tout', [false, false]],
  ])('%s, lignes que Vigilia joint (Communicantes, Hanc igitur) ; %s', async (date, _reason, expected) => {
    const [typical] = await readTypicalMasses(date, date);
    const displayed = (typical!.mass.finalText ?? []).join('\n');
    const settings = parseEngineSettings({ policy: 'divinum-officium', overrides: {} });
    const plan = planMass(parseCivilDate(date), data, settings);
    const { parts } = composeOrdinary(plan, 1, data, texts, settings);
    const items = parts.flatMap((part) => part.blocks.flatMap((block) => block.items));
    const joined = items.flatMap((item) =>
      item.kind === 'text' && item.isJoined && item.token === null ? [item.text] : [],
    );
    // Vrai : DO sépare cette ligne de la phrase qu'elle finit.
    const isSeparated = joined.map((text) => {
      // Un début assez long pour n'être qu'à un endroit : d'autres oraisons commencent de même.
      const before = displayed.split(text.slice(0, 40));
      expect(before).toHaveLength(2);
      return /<br\/>\s*$/u.test(before[0]!);
    });
    expect(isSeparated).toEqual(expected);
  });
});
