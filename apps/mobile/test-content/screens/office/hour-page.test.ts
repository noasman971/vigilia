// Page d'une heure sur la base publique : les huit heures, toute l'année 2026 et les jours à part des autres années. Rien de
// perdu, aucune marque montrée, chaque partie nommée, et une heure annoncée est entière. Exige content/build/public.sqlite.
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
  requireReady(readHourContent({ engine, ...content }, { date, hour, book: 'day' }, settings));

const DATES = Array.from({ length: 365 }, (_, index) =>
  formatCivilDate(convertDayOfYearToDate(2026, index + 1)),
);

/** Jours dont l'office est d'un fichier que 2026 a déjà, mais dit autrement (docs/office.md, section 10). */
const SPECIAL_DATES = [
  ...['2023-12-24', '2024-02-29', '2024-11-02', '2025-11-03', '2029-12-31', '2030-01-12', '2030-01-13'],
  ...['2027-03-29', '2035-04-02', '2038-07-01'],
];

/** De 2020 à 2050, le premier jour de chaque office que 2026 n'a pas. */
function listOtherOffices(): string[] {
  const readFile = (date: string) => engine.day(date).office.precedence.winnerFile;
  const files = new Set([...DATES, ...SPECIAL_DATES].map(readFile));
  const found: string[] = [];
  const last = `${VERIFIED_YEARS.last}-12-31`;
  for (let date = `${VERIFIED_YEARS.first}-01-01`; date <= last; date = addDays(date, 1)) {
    const file = readFile(date);
    if (files.has(file)) continue;
    files.add(file);
    found.push(date);
  }
  return found;
}

type Entry = { readonly name: string; readonly composed: ComposedHour; readonly ready: ReadyHour };

const readEntries = (dates: readonly string[]): Entry[] =>
  OFFICE_HOURS.flatMap((hour) =>
    dates.map((date) => ({
      ...{ name: `${date}, ${hour}`, composed: engine.hour(date, hour), ready: read(date, hour) },
    })),
  );

/** Les huit heures de chaque jour de 2026, puis des jours à part des autres années. */
const YEAR: readonly Entry[] = readEntries(DATES);
const OTHER_DATES = [...SPECIAL_DATES, ...listOtherOffices()];
const HOURS: readonly Entry[] = [...YEAR, ...readEntries(OTHER_DATES)];

/** Une ligne et le signe qui l'ouvre, s'il y en a un. */
const writeSigned = (sign: string | null, text: string): string => (sign === null ? text : `${sign} ${text}`);

/** Texte montré d'un bloc, signe et numéro compris ; vide pour ce qui est de l'app : titres français, omissions. */
function readShownText(block: HourPageBlock): string {
  switch (block.kind) {
    case 'partTitle':
      return block.latinTitle ?? (block.titleLanguage === 'la' ? block.title : '');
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

/** Parenthèses d'une rubrique : elles s'en vont, sauf d'un numéro (plus bas), et entre « /: » et « :/ ». */
const dropRubricParentheses = (line: string): string =>
  line.replace(
    /(\/:.*?:\/|\(\d+[a-z]?\))|\(([^()]*)\)/g,
    (_, kept?: string, inner?: string) => kept ?? inner ?? '',
  );

/**
 * Une ligne du moteur, ses marques traduites comme l'app les montre. Écrit ici sans l'analyseur de l'app : lui seul est
 * ainsi à l'épreuve. Numéros de versets sans leur psaume ni leur lettre ; « ‡ » d'un verset en « † », mais la marque de
 * reprise « /:‡:/ » reste « ‡ » ; voyelle élidée « Imbr[e] » entière ; ni « ~ » (la ligne continue) ni « % » (lien) ;
 * un point au bout d'une antienne qui n'en a pas, comme Divinum Officium.
 */
const translateMarks = (line: string): string =>
  line
    .replace(/\{:[^}]*:\}/g, '')
    .replace(/[~%[\]]/g, '')
    .replace(/^\d+:(?=\d)/, '')
    .replace(/^(\d+)[a-z]\b/, '$1')
    .replace(/\((\d+)[a-z]?\)/g, '$1')
    .replace(/^(Ant\. .*[\p{L}\p{N}])\s*$/u, '$1.')
    .replace(/^(?:!!? ?|[vr]\. |_$)/, '')
    .replace(/^R\.(?:br\.)? /, '℟ ')
    .replace(/^V\. /, '℣ ')
    .replace(/\+{1,3}/g, '✠')
    .replace(/(\/:‡:\/)|‡/g, (_, resumption?: string) => (resumption === undefined ? '†' : '‡'))
    .replace(/\/:|:\//g, '');

function readComposedItem(item: HourItem): string {
  if (item.kind !== 'text' && item.kind !== 'psalm') return '';
  const heading = item.kind === 'psalm' && item.heading !== null ? item.heading : { title: '', place: '' };
  const isRubric = item.kind === 'psalm' || item.parentheses === 'rubric';
  const lines = item.text.split('\n').map((line) => (isRubric ? dropRubricParentheses(line) : line));
  return [heading.title, heading.place, ...lines.map(translateMarks)].join('\n');
}

/** Une partie dite, avec l'étiquette de la base. Celle du premier nocturne suit celle de l'ensemble, après une virgule. */
function readComposedPart({ key, title: label, blocks, omission }: HourPart): string {
  if (omission !== null) return '';
  const text = blocks.flatMap(({ title, items }) => [title ?? '', ...items.map(readComposedItem)]);
  return [key === 'nocturns' ? `${label},` : (label ?? ''), ...text].join('\n');
}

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
 * Ce qui empêche d'ouvrir une heure : un texte absent, une partie vide, ou pas assemblée. Un titre sans fournisseur rend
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

describe('les huit heures', () => {
  test('chacune est composée en entier, chaque jour de 2026 et les jours à part', () => {
    for (const hour of OFFICE_HOURS) expect(countProviders(hour), hour).toBeGreaterThan(0);
    const gaps = HOURS.flatMap(({ name, composed }) => listGaps(composed).map((gap) => `${name}, ${gap}`));
    expect(gaps).toEqual([]);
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

describe('toute l’année 2026, et les jours à part des autres années', () => {
  test('les jours à part : ceux que 2026 n’a pas, chacun une fois', () => {
    expect(new Set(OTHER_DATES).size).toBe(OTHER_DATES.length);
    expect(OTHER_DATES.filter((date) => date.startsWith('2026'))).toEqual([]);
    expect(HOURS).toHaveLength((365 + OTHER_DATES.length) * OFFICE_HOURS.length);
    console.info(`${HOURS.length} heures, dont ${OTHER_DATES.length} jours hors de 2026.`);
  });

  test('chaque bloc montre ce que rend le moteur, mot à mot', { timeout: 120_000 }, () => {
    const losses = HOURS.flatMap(({ name, composed, ready: { page } }) => {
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

  /** « 16b » se lit dans un titre (« Psaume 17 (2–16b) »), jamais dans un texte. */
  const isRaw = (text: string, isHeading = false) =>
    /[$&@#_~`+{}%=^<>[\]⟦⟧]|\/:|:\/|::|!!|^\s*!|wait\d/u.test(text) ||
    /^(?:[VRvr]|R\.br)\. /.test(text) ||
    (!isHeading && /\d\p{L}/u.test(text));

  test('aucun jeton, aucun manque, aucune marque de la base', { timeout: 60_000 }, () => {
    const raw = HOURS.flatMap(({ name, ready: { page } }) =>
      page.blocks
        .filter((block) => {
          const texts = [readShownText(block), block.spoken];
          return block.kind === 'missing' || texts.some((text) => isRaw(text, block.kind === 'heading'));
        })
        .map(({ id, kind }) => `${name}, ${id} (${kind})`),
    );
    expect(raw).toEqual([]);
  });

  test('la garde voit un jeton, une marque, une ligne « _ »', () => {
    const marks = [
      '$Oremus',
      '&Gloria',
      '_',
      'wait16',
      '/:Lorem:/',
      'nisi %Laudes%',
      '= Lorem',
      '<br/>',
      'Imbr[e]',
      '⟦manquant x⟧',
    ];
    expect(marks.filter((text) => !isRaw(text))).toEqual([]);
    expect(isRaw('Dómine, * lábia mea ‡ apéries.')).toBe(false);
  });

  test('chaque partie a un nom français, et l’étiquette latine de la base quand elle en a une', () => {
    const titles = HOURS.flatMap(({ name, ready: { page } }) =>
      page.blocks.flatMap((block) => (block.kind === 'partTitle' ? [{ name, ...block }] : [])),
    );
    expect(titles.filter(({ titleLanguage }) => titleLanguage !== 'fr').map(({ name }) => name)).toEqual([]);
    // Sans étiquette dans la base : une heure écrite en entier, la rubrique de tête, le début de Complies, et ce que l'étiquette
    // d'avant nomme déjà (le verset après « Capitulum Hymnus Versus », les mémoires après « Oratio »).
    const unlabelled = titles.filter(({ latinTitle }) => latinTitle === null);
    expect(new Set(unlabelled.map(({ partId }) => partId.replace(/\.\d$/, '')))).toEqual(
      new Set(['special', 'prelude', 'opening', 'short-responsory', 'versicle', 'commemorations']),
    );
    const names = HOURS.flatMap(({ ready: { page } }) => page.parts.map(({ title }) => title));
    expect(names.filter((name) => name.trim() === '')).toEqual([]);
    console.info(`${titles.length} parties dites, ${unlabelled.length} sans étiquette latine.`);
  });

  test('le même titre français ne paraît pas deux fois de suite', () => {
    const twice = HOURS.flatMap(({ name, ready: { page } }) => {
      const titles = page.blocks.flatMap((block) => {
        if (block.kind === 'partTitle') return [block.title];
        return block.kind === 'heading' && block.language === 'fr' ? [block.text] : [];
      });
      return titles
        .filter((title, index) => title === titles[index - 1])
        .map((title) => `${name} : ${title}`);
    });
    expect(twice).toEqual([]);
  });

  test('identifiants uniques, et chaque repère mène à un bloc', { timeout: 60_000 }, () => {
    for (const { name, ready } of HOURS) {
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

  test('à Matines, la première leçon d’un nocturne commence au verset qui suit les psaumes', () => {
    let count = 0;
    const wrong = HOURS.filter(({ ready }) => ready.heading.hour === 'matins').flatMap(({ name, ready }) => {
      const { blocks, marks } = ready.page;
      return marks.flatMap((mark, index) => {
        if (!mark.title.startsWith('Leçon ') || marks[index - 1]?.title.startsWith('Leçon ')) return [];
        count += 1;
        const place = blocks.findIndex(({ id }) => id === mark.id);
        const [before, start] = blocks
          .slice(place - 1, place + 1)
          .map((block) => block && readShownText(block));
        const isVersicle = start?.startsWith('℣ ') === true && !start.startsWith('℣ Jube');
        return isVersicle && before?.startsWith('Ant. ') === true ? [] : [`${name}, ${mark.title}`];
      });
    });
    expect(wrong).toEqual([]);
    // Un nocturne ou trois : jamais moins d'un par jour.
    expect(count).toBeGreaterThan(DATES.length + OTHER_DATES.length);
  });

  test('sans rubriques, seules des rubriques partent', { timeout: 120_000 }, () => {
    const isRubric = ({ kind }: HourPageBlock) => kind === 'rubric';
    for (const { name, ready } of HOURS) {
      const { date, hour } = ready.heading;
      const kept = new Set(read(date, hour, WITHOUT_RUBRICS).page.blocks.map(({ id }) => id));
      const { blocks } = ready.page;
      // Une partie faite de rubriques seules s'en va avec son titre (rubrique de tête des Vêpres du Vendredi saint).
      const hasText = (partId: string) =>
        blocks.some((block) => block.partId === partId && !block.isPartTitle && !isRubric(block));
      const lost = blocks.filter(
        (block) => !kept.has(block.id) && !isRubric(block) && !(block.isPartTitle && !hasText(block.partId)),
      );
      expect(
        lost.map(({ id }) => id),
        name,
      ).toEqual([]);
    }
  });

  test('chaque jour a le titre et la couleur de son office', () => {
    const unnamed = HOURS.filter(({ ready }) => {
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
      { date, hour: 'compline', book: 'day' },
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

  test.each<[string, OfficeHour, object]>([
    // La veille d'une fête, d'un samedi à un dimanche : l'office du lendemain, et son jour.
    ['2026-12-24', 'vespers', { nextDay: '2026-12-25', vespers: 'first' }],
    ['2026-10-10', 'vespers', { nextDay: '2026-10-11', vespers: 'first' }],
    ['2026-10-10', 'compline', { nextDay: '2026-10-11', vespers: null }],
    ['2026-10-31', 'vespers', { nextDay: '2026-11-01', vespers: 'first' }],
    ['2026-10-31', 'compline', { nextDay: '2026-11-01', vespers: null }],
    // Le jour même : secondes Vêpres si les premières se sont dites.
    ['2026-12-25', 'vespers', { nextDay: null, vespers: 'second' }],
    ['2026-10-11', 'vespers', { nextDay: null, vespers: 'second' }],
    // Ou si la veille en a fait mémoire : un dimanche après S. Marc, la Toussaint après le Christ Roi.
    ['2026-04-26', 'vespers', { nextDay: null, vespers: 'second' }],
    ['2027-11-01', 'vespers', { nextDay: null, vespers: 'second' }],
    ['2025-12-08', 'vespers', { nextDay: null, vespers: 'second' }],
    // Le dimanche après une fête du Seigneur : la veille n'en a rien dit, la tête non plus.
    ['2024-01-14', 'vespers', { nextDay: null, vespers: null }],
    // Une fête de IIe classe, une férie, Pâques après le Samedi saint : une seule fois les Vêpres.
    ['2026-12-28', 'vespers', { nextDay: null, vespers: null }],
    ['2026-12-23', 'vespers', { nextDay: null, vespers: null }],
    ['2026-04-05', 'vespers', { nextDay: null, vespers: null }],
  ])('%s, %s : le jour et le rang des Vêpres', (date, hour, expected) => {
    expect(read(date, hour).heading.office).toMatchObject(expected);
  });

  test('en 2026, aucune heure du jour ne dit l’office du lendemain ; Complies suivent les Vêpres', () => {
    const said = YEAR.map(({ ready: { heading } }) => heading);
    const isOfNextDay = (hour: OfficeHour) =>
      said
        .filter((heading) => heading.hour === hour && heading.office?.nextDay !== null)
        .map(({ date }) => date);
    for (const hour of OFFICE_HOURS.slice(0, 6)) expect(isOfNextDay(hour), hour).toEqual([]);
    expect(isOfNextDay('compline')).toEqual(isOfNextDay('vespers'));
    const count = (rank: string) => said.filter(({ office }) => office?.vespers === rank).length;
    expect([count('first'), count('second'), isOfNextDay('vespers').length]).toEqual([61, 65, 61]);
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
    const shown = page.blocks
      .filter((block) => block.partId === 'marian-antiphon' && block.kind !== 'partTitle')
      .map(readShownText);
    const plain = shown
      .join('')
      .normalize('NFD')
      .replace(/[\p{M}\p{P}]/gu, '');
    expect(plain.startsWith(name)).toBe(true);
  });
});
