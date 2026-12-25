// Page d'une heure sur la base publique, toute l'année 2026 : rien de perdu, aucune marque montrée, et une heure annoncée
// est entière. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import {
  computeHourOffice,
  convertDayOfYearToDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  HOUR_PROVIDERS,
  OFFICE_HOURS,
  parseCivilDate,
  type ComposedHour,
  type HourItem,
  type HourPart,
  type OfficeHour,
} from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { addDays, describeDay, VERIFIED_YEARS } from '../../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { joinRuns } from '../../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import {
  readHourContent,
  type HourContent,
  type ReadyHour,
} from '../../../src/screens/office/hour-content.ts';
import { describeHourHeading } from '../../../src/screens/office/hour-heading.ts';
import type { HourPageBlock } from '../../../src/screens/office/hour-page.ts';
import { AVAILABLE_HOURS } from '../../../src/screens/office/hours.ts';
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
const WITHOUT_RUBRICS = { ...DEFAULT_SETTINGS, showRubrics: false };

function requireReady(hour: HourContent): ReadyHour {
  if (hour.status === 'failed') throw new Error(hour.detail);
  return hour;
}

/** Heure telle que l'écran la prépare. */
const read = (date: string, hour: OfficeHour = 'compline', settings = DEFAULT_SETTINGS): ReadyHour =>
  requireReady(readHourContent({ engine, ...content }, { date, hour }, settings));

const DATES = Array.from({ length: 365 }, (_, index) =>
  formatCivilDate(convertDayOfYearToDate(2026, index + 1)),
);

type Entry = { readonly name: string; readonly composed: ComposedHour; readonly ready: ReadyHour };

/** Chaque heure que l'app annonce, chaque jour de 2026. */
const YEAR: readonly Entry[] = AVAILABLE_HOURS.flatMap((hour) =>
  DATES.map((date) => ({
    ...{ name: `${date}, ${hour}`, composed: engine.hour(date, hour), ready: read(date, hour) },
  })),
);

/** Une ligne et le signe qui l'ouvre, s'il y en a un. */
const writeSigned = (sign: string | null, text: string): string => (sign === null ? text : `${sign} ${text}`);

/** Texte montré d'un bloc, signe et numéro compris ; vide pour ce qui est de l'app : titres français, omissions. */
function readShownText(block: HourPageBlock): string {
  switch (block.kind) {
    case 'signed':
      return writeSigned(block.sign, joinRuns(block.runs));
    case 'psalmVerse':
      return writeSigned(block.number, joinRuns(block.runs));
    case 'stanza':
      return block.lines.map(({ sign, runs }) => writeSigned(sign, joinRuns(runs))).join('\n');
    case 'reference':
      return block.text;
    case 'heading':
      return block.language === 'fr' ? (block.latinTitle ?? '') : block.text;
    default:
      return 'runs' in block ? joinRuns(block.runs) : '';
  }
}

/**
 * Une ligne du moteur, ses marques traduites comme l'app les montre. Écrit ici sans l'analyseur de l'app : lui seul est
 * ainsi à l'épreuve. Numéros de versets sans leur psaume ni leur lettre ; « ‡ » d'un verset en « † ».
 */
const translateMarks = (line: string): string =>
  line
    .replace(/\{:[^}]*:\}/g, '')
    .replace(/^\d+:(?=\d)/, '')
    .replace(/^(\d+)[a-z]\b/, '$1')
    .replace(/\((\d+)[a-z]?\)/g, '$1')
    .replace(/^(?:!!? ?|[vr]\. |_$)/, '')
    .replace(/^R\.(?:br\.)? /, '℟ ')
    .replace(/^V\. /, '℣ ')
    .replace(/\+{1,3}/g, '✠')
    .replace(/‡/g, '†')
    .replace(/\/:|:\//g, '');

function readComposedItem(item: HourItem): string {
  if (item.kind !== 'text' && item.kind !== 'psalm') return '';
  const heading = item.kind === 'psalm' && item.heading !== null ? item.heading : { title: '', place: '' };
  return [heading.title, heading.place, ...item.text.split('\n').map(translateMarks)].join('\n');
}

const readComposedPart = ({ blocks }: HourPart): string =>
  blocks.flatMap(({ title, items }) => [title ?? '', ...items.map(readComposedItem)]).join('\n');

/** Les mots, dans l'ordre : seule la longueur d'un blanc ne compte pas. Deux mots collés sont un écart. */
const listWords = (text: string) => text.split(/\s+/u).filter(Boolean).join(' ');

/** Premier écart entre deux textes, en court ; vide s'ils sont égaux. */
function describeDifference(shown: string, composed: string): string {
  if (shown === composed) return '';
  const index = [...composed].findIndex((_, place) => shown[place] !== composed[place]);
  const cut = (text: string) => text.slice(Math.max(0, index - 10), index + 25);
  return `montré « ${cut(shown)} », composé « ${cut(composed)} »`;
}

/**
 * Ce qui empêche d'annoncer une heure : un texte absent, une partie vide, ou pas assemblée. Un titre sans fournisseur rend
 * une partie « pas assemblée » (`hour-parts.ts` du moteur).
 */
function listGaps({ parts }: Pick<ComposedHour, 'parts'>): string[] {
  return parts.flatMap((part) => {
    const isAbsent = part.blocks.some(({ items }) => items.some(({ kind }) => kind === 'absence'));
    const gaps = [
      part.isAssembled ? null : 'pas assemblée',
      isAbsent ? 'texte absent' : null,
      part.omission === null && part.blocks.length === 0 ? 'vide, sans omission' : null,
    ];
    return gaps.filter((gap) => gap !== null).map((gap) => `${part.key} : ${gap}`);
  });
}

const countProviders = (hour: OfficeHour): number => Object.keys(HOUR_PROVIDERS[hour] ?? {}).length;

describe('AVAILABLE_HOURS', () => {
  test('chaque heure annoncée est composée en entier, chaque jour de 2026', () => {
    expect(YEAR).toHaveLength(365 * AVAILABLE_HOURS.length);
    for (const hour of AVAILABLE_HOURS) expect(countProviders(hour), hour).toBeGreaterThan(0);
    const gaps = YEAR.flatMap(({ name, composed }) => listGaps(composed).map((gap) => `${name}, ${gap}`));
    expect(gaps).toEqual([]);
  });

  test('la garde voit une heure dont le moteur n’a pas les fournisseurs', () => {
    for (const hour of OFFICE_HOURS.filter((name) => countProviders(name) === 0)) {
      expect(AVAILABLE_HOURS).not.toContain(hour);
      expect(listGaps(engine.hour('2026-12-23', hour)), hour).not.toEqual([]);
    }
  });

  test('la garde voit une partie pas assemblée, un texte absent, une partie vide', () => {
    const [part] = engine.hour('2026-12-23', 'compline').parts;
    if (part === undefined) throw new Error('Complies sans partie.');
    const absence = { kind: 'absence', file: 'Psalterium/Test', section: 'Test' } as const;
    const wrong: readonly Partial<HourPart>[] = [
      { isAssembled: false },
      { blocks: [{ title: null, items: [absence] }] },
      { blocks: [] },
    ];
    for (const patch of wrong) expect(listGaps({ parts: [{ ...part, ...patch }] })).toHaveLength(1);
    expect(listGaps({ parts: [part] })).toEqual([]);
  });
});

describe('toute l’année 2026', () => {
  test('chaque bloc montre ce que rend le moteur, mot à mot', { timeout: 120_000 }, () => {
    const losses = YEAR.flatMap(({ name, composed, ready: { page } }) => {
      const shown = listWords(page.blocks.map(readShownText).join('\n'));
      const difference = describeDifference(
        shown,
        listWords(composed.parts.map(readComposedPart).join('\n')),
      );
      return difference === '' ? [] : [`${name} : ${difference}`];
    });
    expect(losses).toEqual([]);
  });

  test('la comparaison voit deux mots collés ; un blanc plus long ne compte pas', () => {
    const composed = listWords('Lorem ipsum: * dolor');
    expect(describeDifference(listWords('Loremipsum: * dolor'), composed)).not.toBe('');
    expect(describeDifference(listWords(' Lorem  ipsum:\n* dolor'), composed)).toBe('');
  });

  test('aucun jeton, aucun manque, aucune marque de la base', { timeout: 60_000 }, () => {
    const isRaw = (text: string) =>
      /[$&@#_~`+{}⟦⟧‡]|\/:|:\/|::|\d\p{L}|!!|^\s*!/u.test(text) || /^(?:[VRvr]|R\.br)\. /.test(text);
    const raw = YEAR.flatMap(({ name, ready: { page } }) =>
      page.blocks
        .filter((block) => block.kind === 'missing' || isRaw(readShownText(block)) || isRaw(block.spoken))
        .map(({ id, kind }) => `${name}, ${id} (${kind})`),
    );
    expect(raw).toEqual([]);
  });

  test('identifiants uniques, et chaque repère mène à un bloc', { timeout: 60_000 }, () => {
    for (const { name, ready } of YEAR) {
      const { blocks, marks, parts } = ready.page;
      const ids = blocks.map(({ id }) => id);
      expect(new Set(ids).size, name).toBe(ids.length);
      expect(findMarkBlocks(marks, blocks), name).not.toContain(-1);
      expect(parts.length, name).toBeGreaterThan(0);
      // Le texte de la base ne vient jamais sans sa source.
      const unsourced = parts.filter(({ isOmitted, sources }) => isOmitted !== (sources.length === 0));
      expect(unsourced, name).toEqual([]);
    }
  });

  test('sans rubriques, seules des rubriques partent', { timeout: 120_000 }, () => {
    const isRubric = ({ kind }: HourPageBlock) => kind === 'rubric';
    for (const { name, ready } of YEAR) {
      const { date, hour } = ready.heading;
      const kept = new Set(read(date, hour, WITHOUT_RUBRICS).page.blocks.map(({ id }) => id));
      const lost = ready.page.blocks.filter((block) => !kept.has(block.id) && !isRubric(block));
      expect(
        lost.map(({ id }) => id),
        name,
      ).toEqual([]);
    }
  });

  test('chaque jour a le titre et la couleur de son office', () => {
    const unnamed = YEAR.filter(({ ready }) => {
      const { office } = ready.heading;
      return office === null || office.title === null || office.colorLine === null;
    });
    expect(unnamed.map(({ name }) => name)).toEqual([]);
  });
});

describe('titre de l’office dans la tête', () => {
  /** Tête de Complies, sans composer leurs textes : la même que celle de l'écran. */
  function readHeading(date: string) {
    const office = computeHourOffice(parseCivilDate(date), 'compline', content.data, DEFAULT_ENGINE_SETTINGS);
    const heading = describeHourHeading(
      { engine, data: content.data },
      { date, hour: 'compline' },
      { office },
    );
    return { office, title: heading.office?.title };
  }

  test.each([
    ['2026-08-02', 'Dominica X Post Pentecosten I. Augusti'],
    ['2026-09-23', 'Feria Quarta Quattuor Temporum Septembris'],
    ['2026-09-25', 'Feria Sexta Quattuor Temporum Septembris'],
  ])('le %s : la semaine du mois et les Quatre-Temps, comme Aujourd’hui', (date, title) => {
    expect(describeDay(engine, content.data, date).title).toBe(title);
    expect(read(date).heading.office?.title).toBe(title);
  });

  test('de 2020 à 2050 : le titre d’Aujourd’hui, le jour de l’office', { timeout: 300_000 }, () => {
    const wrong: string[] = [];
    const otherOffices: string[] = [];
    let count = 0;
    for (
      let date = `${VERIFIED_YEARS.first}-01-01`;
      date <= `${VERIFIED_YEARS.last}-12-31`;
      date = addDays(date, 1)
    ) {
      count += 1;
      const { office, title } = readHeading(date);
      const officeDay = formatCivilDate(office.officeDate);
      if (engine.day(officeDay).office.precedence.winnerFile !== office.file) {
        otherOffices.push(`${date} : ${title}`);
      } else if (title !== describeDay(engine, content.data, officeDay).title) {
        wrong.push(`${date} : ${title}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(count).toBe(11_323);
    // Un samedi 23 décembre au soir, l'heure est du IVe dimanche de l'Avent ; le 24, à Laudes, la vigile l'emporte.
    expect(otherOffices).toEqual(
      ['2023', '2028', '2034', '2045'].map((year) => `${year}-12-23 : Dominica IV Adventus`),
    );
  });
});

test('aucun psaume, aucun cantique n’a de parenthèse dite : elles se montrent toutes en rubrique', () => {
  const letters =
    'Aleph Beth Ghimel Daleth He Vav Zai Heth Teth Joth Caph Lamed Mem Nun Samech Ain Phe Sade Coph Res Sin Thau';
  const rubrics = new Set(['fit reverentia', 'Fit reverentia:', ...letters.split(' ')]);
  let fileCount = 0;
  const unknown = Array.from({ length: 300 }, (_, index) => `Psalterium/Psalmorum/Psalm${index + 1}`).flatMap(
    (file) =>
      content.texts.findVariants('horas', file, '__preamble', 'la').flatMap(({ text }) => {
        fileCount += 1;
        // La première ligne d'un cantique est son titre, entre parenthèses.
        const verses = text.split('\n').filter((line) => !/^\(Canticum .*\)$/.test(line));
        const found = [...verses.join('\n').matchAll(/\(([^)]*)\)/g)].map(([, inner = '']) => inner);
        return found
          .filter((inner) => !/^\d+[a-z]?$/.test(inner) && !rubrics.has(inner))
          .map((inner) => `${file} : ${inner}`);
      }),
  );
  expect(unknown).toEqual([]);
  expect(fileCount).toBeGreaterThan(200);
});

/** Parties d'une heure : « Hymne », ou « (Hymne) » si elle ne se dit pas. */
const listParts = ({ page }: ReadyHour) =>
  page.parts.map(({ title, isOmitted }) => (isOmitted ? `(${title})` : title));
const listOmissions = ({ page }: ReadyHour) =>
  page.blocks.flatMap((block) => (block.kind === 'omission' ? [block.text] : []));

const ORDINARY_PARTS = [
  ...['Début', 'Leçon brève', 'Examen et Confiteor', 'Psaumes', 'Hymne', 'Capitule', 'Répons bref', 'Verset'],
  ...['Cantique de Siméon', 'Oraison', 'Conclusion', 'Antienne à la Vierge'],
];

describe('jours témoins', () => {
  test('un mercredi de l’Avent : toutes les parties, trois psaumes, rien d’omis', () => {
    const hour = read('2026-12-23');
    expect(listParts(hour)).toEqual(ORDINARY_PARTS);
    expect(listOmissions(hour)).toEqual([]);
    expect(
      hour.page.marks.filter(({ parentId }) => parentId === 'psalmody').map(({ title }) => title),
    ).toEqual([...['Psaume 33 (2–11)', 'Psaume 33 (12–23)', 'Psaume 60']]);
    expect(hour.heading.office).toMatchObject({ nextDay: null, colorLine: { color: 'violet' } });
  });

  test('un dimanche : les psaumes du dimanche', () => {
    const hour = read('2026-10-11');
    expect(listParts(hour)).toEqual(ORDINARY_PARTS);
    expect(
      hour.page.marks.filter(({ parentId }) => parentId === 'psalmody').map(({ title }) => title),
    ).toEqual([...['Psaume 4', 'Psaume 90', 'Psaume 133']]);
    expect(hour.heading.office).toMatchObject({ colorLine: { color: 'green' } });
  });

  test('le 24 décembre au soir : l’office du lendemain, en blanc, et son jour est dit', () => {
    const { office, lampColor, date } = read('2026-12-24').heading;
    expect(date).toBe('2026-12-24');
    expect(office).toMatchObject({ nextDay: '2026-12-25', colorLine: { color: 'white' } });
    expect(lampColor).toBe('white');
  });

  test('le Vendredi saint : l’heure écrite en entier, sans Gloria Patri', () => {
    const hour = read('2026-04-03');
    expect(listParts(hour)).toEqual(['Complies']);
    expect(listOmissions(hour)).toEqual(Array.from({ length: 4 }, () => 'Pas de Gloria Patri ici.'));
    expect(hour.page.marks.map(({ title }) => title)).toEqual([
      ...['Complies', 'Psaume 4', 'Psaume 90', 'Psaume 133', 'Cantique de Siméon'],
    ]);
  });

  test('l’octave de Pâques omet quatre parties, et le dit ; le reste du temps pascal, aucune', () => {
    const octave = read('2026-04-08');
    expect(listParts(octave).filter((title) => title.startsWith('('))).toEqual([
      ...['(Hymne)', '(Capitule)', '(Répons bref)', '(Verset)'],
    ]);
    expect(listOmissions(octave)).toEqual([
      ...['Pas d’hymne ce jour-là.', 'Pas de capitule ce jour-là.'],
      ...['Pas de répons bref ce jour-là.', 'Pas de verset ce jour-là.'],
    ]);
    const later = read('2026-05-06');
    expect(listParts(later)).toEqual(ORDINARY_PARTS);
    expect(listOmissions(later)).toEqual([]);
  });

  test('le 2 novembre : l’office des défunts, puis son oraison', () => {
    const hour = read('2026-11-02');
    expect(listParts(hour)).toEqual(['Complies', 'Oraison']);
    expect(hour.heading.office).toMatchObject({ colorLine: { color: 'black' } });
  });

  test.each([
    ['2026-12-23', 'Alma Redemptoris Mater'],
    ['2026-02-02', 'Ave Regina'],
    ['2026-04-15', 'Regina'],
    ['2026-10-07', 'Salve Regina'],
  ])('l’antienne mariale du %s : %s', (date, name) => {
    const { page } = read(date);
    const part = page.parts.find(({ id }) => id === 'marian-antiphon');
    expect(
      part?.sources.map(({ section }) => section).filter((section) => section.startsWith('ant ')),
    ).toEqual([expect.stringContaining(name)]);
    const shown = page.blocks.filter(({ partId }) => partId === 'marian-antiphon').map(readShownText);
    const plain = shown
      .join('')
      .normalize('NFD')
      .replace(/[\p{M}\p{P}]/gu, '');
    expect(plain.startsWith(name)).toBe(true);
  });
});
