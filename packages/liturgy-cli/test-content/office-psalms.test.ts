// Psaumes et prières de l'office sur la base publique (npm run test:contenu ; phase 5, lot L5). Exige
// content/build/public.sqlite.
//
// Le découpage ne perd aucun caractère ; chaque référence et chaque appel que la base écrit pour 1960 se lit ;
// 31 janvier 2026, Vêpres et Complies, veille de la Septuagésime. Valeurs de DO relevées le 24 décembre 2026 dans
// l'oracle des heures (numéros et places, aucun texte liturgique). L'égalité avec DO sur un mois entier est dans
// `tools/reference/test-oracle/office-psalms.test.ts`.
//
// Le moteur est importé par chemin relatif : ces fonctions ne sont pas encore exportées par `src/index.ts`.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  createExplanationRecorder,
  createTextConditionContext,
  listRecordedSteps,
  parseCivilDate,
  processConditionalLines,
  type HourItem,
} from '@vigilia/liturgy-engine';
import { readCallToken } from '../../liturgy-engine/src/mass/ordinary/ordinary-script.ts';
import { expandPrayer, splitHourText } from '../../liturgy-engine/src/office/prayers/expand-prayer.ts';
import type { PrayerContext, PrayerOffice } from '../../liturgy-engine/src/office/prayers/prayer-context.ts';
import { cutPsalm, readPsalmFile } from '../../liturgy-engine/src/office/psalms/psalm-lines.ts';
import { parsePsalmList } from '../../liturgy-engine/src/office/psalms/psalm-reference.ts';
import {
  readPsalm,
  type PsalmPiece,
  type PsalmReading,
} from '../../liturgy-engine/src/office/psalms/read-psalm.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);
const texts = createTextLookup(database.rows);

/** Texte brut d'une section de l'office. */
function readRaw(file: string, section: string): string {
  const [variant] = texts.findVariants('horas', file, section, 'la');
  if (variant === undefined) throw new Error(`Section absente : horas/${file} [${section}].`);
  return variant.text;
}

function createContext(office: PrayerOffice): PrayerContext {
  const date = parseCivilDate('2026-01-31');
  const conditions = createTextConditionContext({
    date,
    dayOfWeek: office.dayOfWeek,
    week: office.week,
    massNumber: 1,
    winnerFile: office.file,
    winnerTitle: '',
    winnerRule: '',
    retainedCommemoration: null,
    commune: null,
  });
  const decisions = {
    settings: { policy: 'divinum-officium', overrides: {} },
    recorder: createExplanationRecorder(),
  } as const;
  return {
    office,
    rules: { office: { hasRequiemInsteadOfGloria: false } },
    reader: { data, texts, domain: 'horas', date, conditions, decisions, sources: [] },
  };
}

/** Office de la Septuagésime le samedi soir, comme DO le donne (`side` 1, `Quadp1`). */
const createSeptuagesimaEve = (hour: 'vespers' | 'compline') =>
  createContext({
    kind: 'day',
    hour,
    side: 1,
    dayOfWeek: 6,
    week: 'Quadp1',
    file: 'Tempora/Quadp1-0',
    concurrent: null,
  });

/** Mercredi ordinaire. */
const createFeria = () =>
  createContext({
    kind: 'day',
    hour: 'lauds',
    side: 2,
    dayOfWeek: 3,
    week: 'Pent10',
    file: 'Tempora/Pent10-3',
    concurrent: null,
  });

/** Numéros de DO : 150 psaumes, puis les cantiques et le symbole que la base donne. */
const PSALM_NUMBERS = database.rows
  .all(
    "SELECT file FROM texts WHERE domain = 'horas' AND language = 'la' AND section = '__preamble' " +
      "AND file GLOB 'Psalterium/Psalmorum/Psalm[0-9]*'",
  )
  .map(({ file }) => Number(String(file).replace(/^.*Psalm(\d+).*$/u, '$1')));

/** Psautier de la semaine en 1960 : sections des tableaux (Prime à Complies : « Psalmi minor »). */
const DAYS = [0, 1, 2, 3, 4, 5, 6];
const MAJOR_SECTIONS = DAYS.flatMap((day) =>
  ['Laudes1', 'Laudes2', 'Vespera'].map((hour) => `Day${day} ${hour}`),
);
const MATINS_SECTIONS = [...DAYS.map((day) => `Day${day}`), 'Day31'];
const MINOR_SECTIONS = ['Prima', 'Tertia', 'Sexta', 'Nona', 'Completorium'];

/** Références écrites après « ;; ». */
const listAntiphonReferences = (text: string): string[] =>
  text.split('\n').flatMap((line) => {
    const list = line.split(';;')[1]?.trim();
    return list === undefined || list === '' ? [] : [list];
  });

const WEEKLY_LISTS = [
  ...MAJOR_SECTIONS.flatMap((section) =>
    listAntiphonReferences(readRaw('Psalterium/Psalmi/Psalmi major', section)),
  ),
  ...MATINS_SECTIONS.flatMap((section) =>
    listAntiphonReferences(readRaw('Psalterium/Psalmi/Psalmi matutinum', section)),
  ),
  ...MINOR_SECTIONS.flatMap((section) =>
    readRaw('Psalterium/Psalmi/Psalmi minor', section)
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.includes('='))
      // Psaume entre crochets : 4e psaume de Prime, qu'une autre règle dit ou non.
      .map((line) => line.replaceAll(/,?\[\d+\]/gu, '')),
  ),
];

describe('texte des psaumes : rien n’est perdu', () => {
  test('chaque fichier : le titre et les lignes redonnent le texte de la base', () => {
    expect(PSALM_NUMBERS.length).toBeGreaterThan(150);
    let headingCount = 0;
    for (const number of PSALM_NUMBERS) {
      const file = readPsalmFile({ texts }, number);
      const raw = readRaw(`Psalterium/Psalmorum/Psalm${number}`, '__preamble');
      const lines = [...(file?.lines ?? [])];
      if (file?.heading != null) {
        headingCount++;
        const { title, place } = file.heading;
        // Parenthèses ôtées seulement : « (Canticum Zachariæ * Luc. 1:68-79) ».
        const first = raw.split('\n')[0]!;
        expect(first.replaceAll(/[()\s]/gu, ''), String(number)).toBe(
          `${title} * ${place}`.replaceAll(/[()\s]/gu, ''),
        );
        lines.unshift(first);
      }
      expect(lines.join('\n'), String(number)).toBe(raw);
      expect(number > 150 || file?.heading === null, String(number)).toBe(true);
    }
    expect(headingCount).toBeGreaterThan(20);
  });

  test('`readPsalm`, sans antienne : les lignes de la base, caractère pour caractère', () => {
    const context = createFeria();
    for (const number of PSALM_NUMBERS) {
      const reading = readPsalm({ number, from: null, to: null }, context) as PsalmReading;
      expect(reading.psalm.text, String(number)).toBe(readPsalmFile({ texts }, number)!.lines.join('\n'));
    }
  });

  test('avec la marque de reprise : le même texte, une fois la marque ôtée', () => {
    const context = createFeria();
    let markCount = 0;
    for (const section of [
      ...MAJOR_SECTIONS.map((name) => ['major', name]),
      ...MATINS_SECTIONS.map((name) => ['matutinum', name]),
    ]) {
      for (const line of readRaw(`Psalterium/Psalmi/Psalmi ${section[0]}`, section[1]!).split('\n')) {
        const [antiphon = '', list = ''] = line.split(';;');
        const reference = parsePsalmList(list)?.[0];
        if (reference === undefined) continue;
        const { psalm } = readPsalm(reference, context, { antiphon }) as PsalmReading;
        const plain = readPsalm(reference, context) as PsalmReading;
        if (psalm.resumesAntiphon) markCount++;
        expect(psalm.text.split('/:‡:/').length - 1).toBe(psalm.resumesAntiphon ? 1 : 0);
        expect(psalm.text.replace('/:‡:/ ', '')).toBe(plain.psalm.text);
      }
    }
    expect(markCount).toBeGreaterThan(10);
  });
});

describe('références du psautier de la semaine', () => {
  const references = WEEKLY_LISTS.flatMap((list) => {
    const parsed = parsePsalmList(list);
    if (parsed === null) throw new Error(`Référence illisible : « ${list} ».`);
    return parsed;
  });

  test('toutes se lisent, et les 150 psaumes y sont, sauf l’invitatoire', () => {
    const numbers = new Set(references.map(({ number }) => number));
    const missing = Array.from({ length: 150 }, (_, index) => index + 1).filter((n) => !numbers.has(n));
    expect(missing).toEqual([94]);
  });

  test('psaume coupé : ses parts le redonnent en entier, chaque verset une fois', () => {
    const lineCounts = new Map<number, number[]>();
    const seen = new Set<string>();
    for (const reference of references) {
      const key = JSON.stringify(reference);
      if (reference.from === null || seen.has(key)) continue;
      seen.add(key);
      const file = readPsalmFile({ texts }, reference.number)!;
      const { range } = cutPsalm(file, reference);
      expect(range, key).not.toBeNull();
      const counts = lineCounts.get(reference.number) ?? file.lines.map(() => 0);
      for (let line = range![0]; line <= range![1]; line++) counts[line - file.firstLine]!++;
      lineCounts.set(reference.number, counts);
    }
    const exceptions = [...lineCounts].filter(([, counts]) => counts.some((count) => count !== 1));
    // 49 : deux divisions (1-15 en deux parts à Matines, en une ailleurs). 226 (Deut. 32) : 1-27 seulement.
    expect(exceptions.map(([number]) => number).sort((a, b) => a - b)).toEqual([49, 226]);
    expect(lineCounts.get(49)!.every((count) => count >= 1)).toBe(true);
    expect(lineCounts.size).toBe(48);
  });

  test('chaque référence d’une antienne propre ou commune se lit, et ses versets existent', () => {
    const rows = database.rows.all(
      "SELECT file, section, content FROM texts WHERE domain = 'horas' AND language = 'la' " +
        "AND section GLOB 'Ant *' AND content LIKE '%;;%'",
    );
    const context = createFeria();
    let count = 0;
    for (const { file, section, content } of rows) {
      for (const list of listAntiphonReferences(String(content))) {
        const parsed = parsePsalmList(list);
        expect(parsed, `${String(file)} [${String(section)}] ${list}`).not.toBeNull();
        for (const reference of parsed!) {
          count++;
          expect('kind' in readPsalm(reference, context), `${String(file)} ${list}`).toBe(false);
        }
      }
    }
    expect(count).toBeGreaterThan(1500);
  });

  test('Sacré-Cœur, Matines : « ;;46; » se lit, le psaume 46 est dit', () => {
    const lists = listAntiphonReferences(readRaw('Tempora/Pent02-5', 'Ant Matutinum'));
    expect(lists).toContain('46;');
    const parsed = lists.map((list) => parsePsalmList(list));
    expect(parsed).toHaveLength(9);
    expect(parsed).not.toContain(null);
    expect(parsed).toContainEqual([{ number: 46, from: null, to: null }]);
  });
});

/** Appels de l'office en 2026 : inventaire de l'oracle des heures, hors psaumes, leçons et jours à part. */
const CALLS_2026 = [
  ...['$A porta inferi', '$Adjutorium nostrum', '$Amen', '$Benedicite', '$Confiteor', '$Converte nos'],
  ...['$Deo gratias', '$Deus in adjutorium', '$Deus in adjutorium iij', '$Domine exaudi', '$Domine labia'],
  ...['$Fidelium animae', '$Indulgentiam', '$Kyrie', '$Misereatur', '$Oremus', '$Pater noster'],
  ...['$Pater noster Et', '$Pater totum secreto', '$Per Dominum', '$Per Dominum eiusdem', '$Per eumdem'],
  ...['$Preces feriales Laudes', '$Preces feriales Vespera', '$Pretiosa', '$Qui tecum', '$Qui tecum eiusdem'],
  ...['$Qui vivis', '$Requiem', '$Tu autem', '$benedictio Completorium', '$benedictio Completorium Final'],
  ...['$benedictio Prima', '$benedictio Prima2', '$dirigere', '$oratio_Domine', '$oratio_Visita', '$respice'],
  ...['$rubrica Matutinum', '$rubrica Pater secreto', '$rubrica examen'],
  ...['$ant Alma Redemptoris Mater', '$ant Ave Regina caelorum', '$ant Regina caeli', '$ant Salve Regina'],
  ...['&Alleluia', '&Benedicamus_Domino', '&Deus_in_adjutorium', '&Divinum_auxilium', '&Dominus_vobiscum'],
  ...['&Dominus_vobiscum1', '&Gloria', '&Gloria1', '&Gloria2'],
];

const listAbsences = (items: readonly HourItem[]) =>
  items.filter(({ kind }) => kind !== 'text' && kind !== 'psalm');

describe('prières appelées', () => {
  test.each(CALLS_2026)('%s : un texte, sans appel resté', (token) => {
    const items = expandPrayer(createFeria(), token);
    expect(items.length).toBeGreaterThan(0);
    expect(listAbsences(items)).toEqual([]);
    for (const item of items) {
      if (item.kind === 'text')
        expect(item.text.split('\n').filter((line) => /^[$&]/u.test(line))).toEqual([]);
    }
  });

  test('&teDeum : l’hymne de la base, sans la ligne de titre de DO (lot L13)', () => {
    const [hymn, ...others] = expandPrayer(createFeria(), '&teDeum');
    expect(others).toEqual([]);
    expect(hymn).toMatchObject({
      kind: 'text',
      text: readRaw('Psalterium/Common/Prayers', 'Te Deum').trimEnd(),
    });
  });

  test('chaque appel des six gabarits de 1960 se développe', () => {
    const templates = ['Matutinum', 'Laudes', 'Prima', 'Minor', 'Vespera', 'Completorium'];
    const context = createFeria();
    const tokens = new Set(
      templates.flatMap((name) =>
        processConditionalLines(
          readRaw(`Ordinarium/${name}`, '__preamble').split('\n'),
          context.reader.conditions,
        ).lines.flatMap((line) => readCallToken(line) ?? []),
      ),
    );
    expect(tokens.size).toBeGreaterThan(15);
    for (const token of tokens) expect(listAbsences(expandPrayer(context, token)), token).toEqual([]);
  });
});

describe('texte de l’heure : antienne juste avant un psaume', () => {
  const origin = { token: null, parentheses: 'rubric', sources: [] } as const;
  const countMarks = (text: string) => text.split('/:‡:/').length - 1;

  test('psaumes 1 à 150 : l’antienne faite des premiers mots porte la marque, et le psaume aussi', () => {
    const context = createFeria();
    for (let number = 1; number <= 150; number++) {
      const [first = ''] =
        readRaw(`Psalterium/Psalmorum/Psalm${number}`, '__preamble').match(/^\d+:\d+.*$/mu) ?? [];
      const words = first.split(' ').slice(1, 4).join(' ');
      const [antiphon, psalm] = splitHourText(context, `Ant. ${words}\n&psalm(${number})`, origin);
      expect(antiphon, String(number)).toMatchObject({ text: `Ant. ${words} /:‡:/` });
      expect(countMarks((psalm as PsalmPiece).text), String(number)).toBe(1);
    }
  });

  test('Petit Office et autres textes entiers : aucune de leurs antiennes n’est reprise', () => {
    const rows = database.rows.all(
      "SELECT content FROM texts WHERE domain = 'horas' AND language = 'la' AND content LIKE '%&psalm%'",
    );
    const context = createFeria();
    let count = 0;
    for (const { content } of rows) {
      const lines = String(content).split('\n');
      for (const [index, line] of lines.entries()) {
        const before = lines[index - 1] ?? '';
        if (!line.startsWith('&psalm') || !before.startsWith('Ant. ')) continue;
        count++;
        const [antiphon] = splitHourText(context, `${before}\n${line}`, origin);
        expect(antiphon, line).toMatchObject({ text: before.trim() });
      }
    }
    expect(count).toBeGreaterThan(20);
  });
});

describe('Semaine sainte : l’écart avec DO sur « Allelúja » (CR n. 195) est sans effet', () => {
  test('aucun texte propre de ces jours n’a le mot', () => {
    const rows = database.rows.all(
      "SELECT file, section, content FROM texts WHERE domain = 'horas' AND language = 'la' AND file GLOB 'Tempora/Quad6*'",
    );
    expect(rows.length).toBeGreaterThan(100);
    const found = rows.filter(({ content }) => /allel[uú][ij]a/iu.test(String(content)));
    expect(found.map(({ file, section }) => `${String(file)} [${String(section)}]`)).toEqual([]);
  });
});

describe('31 janvier 2026, veille de la Septuagésime', () => {
  const textOf = (context: PrayerContext, token: string) =>
    expandPrayer(context, token)
      .map((item) => (item.kind === 'text' ? item.text : item.kind))
      .join('\n');
  const [alleluia, lausTibi] = readRaw('Psalterium/Common/Prayers', 'Alleluia').trimEnd().split('\n');
  const countAlleluias = (text: string) => text.match(/allelúja/giu)?.length ?? 0;

  test('Vêpres : cinq psaumes du samedi ; « Allelúja » dit encore, et deux fois au Benedicamus', () => {
    const context = createSeptuagesimaEve('vespers');
    const readings = readRaw('Psalterium/Psalmi/Psalmi major', 'Day6 Vespera')
      .trimEnd()
      .split('\n')
      .map((line) => {
        const [antiphon = '', list = ''] = line.split(';;');
        return readPsalm(parsePsalmList(list)![0]!, context, { antiphon }) as PsalmReading;
      });
    expect(readings.map(({ psalm }) => psalm.psalm.number)).toEqual([143, 143, 144, 144, 144]);
    expect(readings.map(({ psalm }) => psalm.text.split('\n').length)).toEqual([9, 9, 7, 6, 9]);
    // Seule la dernière antienne ouvre son psaume (144:13b) ; elle le couvre : la marque est au verset suivant.
    expect(readings.map(({ psalm }) => psalm.resumesAntiphon)).toEqual([false, false, false, false, true]);
    expect(readings[4]!.psalm.text.split('\n').findIndex((line) => line.startsWith('144:14 /:‡:/ '))).toBe(1);
    expect(readings.map(({ psalm }) => psalm.doxology)).toEqual(Array(5).fill('gloria'));

    expect(textOf(context, '&Alleluia')).toBe(alleluia);
    expect(countAlleluias(textOf(context, '&Benedicamus_Domino'))).toBe(4);
    expect(listRecordedSteps(context.reader.decisions.recorder).map(({ ruleId }) => ruleId)).toEqual([
      'psalmody.antiphon-resumption',
      'psalmody.benedicamus-alleluia',
    ]);
  });

  test('Complies : « Laus tibi », et plus d’« Allelúja »', () => {
    const context = createSeptuagesimaEve('compline');
    expect(textOf(context, '&Alleluia')).toBe(lausTibi);
    expect(countAlleluias(textOf(context, '&Benedicamus_Domino'))).toBe(0);
    const list = readRaw('Psalterium/Psalmi/Psalmi minor', 'Completorium').split('\n').at(-1)!;
    const psalms = parsePsalmList(list)!.map((reference) => readPsalm(reference, context) as PsalmReading);
    expect(psalms.map(({ psalm }) => [psalm.psalm.number, psalm.text.split('\n').length])).toEqual([
      [87, 19],
      [102, 12],
      [102, 10],
    ]);
  });
});
