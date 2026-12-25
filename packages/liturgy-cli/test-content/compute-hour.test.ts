// Heures de bout en bout sur la base publique (phase 5 ; ADR 0010, sections 3 et 5) : d'une date à l'heure composée, avec
// l'office et les mémoires que le moteur choisit (`computeHour`). Les huit heures de chaque jour d'une année : entières,
// sans absence, avec leurs sources. L'égalité avec Divinum Officium : `npm run liturgie:heures`. Aucun texte n'est écrit
// ici.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeHour,
  computeHourOffice,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRuleCatalogueEntry,
  OFFICE_HOURS,
  parseCivilDate,
  parseEngineSettings,
  type CivilDate,
  type ComposedHour,
  type EngineSettings,
  type HourInput,
  type OfficeHour,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const INPUT: HourInput = {
  data: readCalendarData(database.rows),
  texts: createTextLookup(database.rows),
  settings: parseEngineSettings({}),
};

/** Heures du soir : leur office peut être celui du lendemain. */
const EVENING_HOURS: ReadonlySet<OfficeHour> = new Set<OfficeHour>(['vespers', 'compline']);
const DAYS_OF_2026 = Array.from({ length: 365 }, (_, index) => convertDayOfYearToDate(2026, index + 1));

/** Phrase d'une étape de l'explication ; un paramètre qui manque reste entre accolades. */
const renderPhrase = ({ ruleId, parameters }: ComposedHour['explanation']['steps'][number]): string =>
  getRuleCatalogueEntry(ruleId).summary.replace(/\{(\w+)\}/gu, (placeholder, name: string) =>
    String(parameters[name] ?? placeholder),
  );

const listItems = ({ parts }: ComposedHour) =>
  parts.flatMap(({ blocks }) => blocks.flatMap(({ items }) => items));

type ComposedItem = ReturnType<typeof listItems>[number];

/** Textes à parenthèse, hors des rubriques que la base écrit « /:(…):/ » : leur sens est au moteur de le dire. */
const listParenthesized = (items: readonly ComposedItem[]) =>
  items.flatMap((item) => (item.kind === 'text' && /(?<!\/:)\(/u.test(item.text) ? [item] : []));

/** Marque de mise en page : aucune lettre (« _ », que Divinum Officium met avant l'hymne). Elle n'a pas de source. */
const isLayoutMark = (text: string): boolean => !/\p{L}/u.test(text);

/** Ce qui manque à une heure : partie pas assemblée, texte absent, texte sans source. */
function listGaps(hour: ComposedHour): string[] {
  const date = formatCivilDate(hour.office.date);
  const missing = hour.parts.filter(({ isAssembled }) => !isAssembled).map(({ key }) => `${date} ${key}`);
  const absences = listItems(hour).filter(({ kind }) => kind === 'absence');
  const unsourced = listItems(hour).filter(
    (item) => 'sources' in item && item.sources.length === 0 && !isLayoutMark(item.text),
  );
  return [
    ...missing,
    ...absences.map(() => `${date} : texte absent`),
    ...unsourced.map(() => `${date} : texte sans source`),
  ];
}

/**
 * Heures de 2020-2050 dont le texte change des réglages courants à la politique de fidélité. Les
 * documents qui disent les huit heures égales à Divinum Officium donnent ce nombre (`office-documents-files.test.ts`).
 */
const HOURS_CHANGED_BY_SETTINGS = 25;

describe('computeHour', () => {
  test.each(OFFICE_HOURS)(
    '%s de chaque jour de 2026 : entière, sans absence, chaque texte avec sa source',
    (id) => {
      const hours = DAYS_OF_2026.map((date) => computeHour(date, id, INPUT));
      expect(hours.flatMap(listGaps)).toEqual([]);
      // Chaque heure dit quelque chose, et son office est du bon côté du jour.
      expect(hours.filter((hour) => listItems(hour).length === 0)).toEqual([]);
      const sides = new Set(hours.map(({ office }) => office.side));
      expect(sides).toEqual(new Set(EVENING_HOURS.has(id) ? [1, 3] : [2]));
    },
    300_000,
  );

  test('les mémoires que l’office annonce se disent, à Laudes et à Vêpres, et nulle part ailleurs', () => {
    const countMemories = (id: OfficeHour): number => {
      const hours = DAYS_OF_2026.map((date) => computeHour(date, id, INPUT));
      const said = hours.filter(({ parts }) =>
        parts.some(({ key, blocks }) => key === 'commemorations' && blocks.length > 0),
      );
      const announced = hours.filter(
        ({ office }) => 'commemorations' in office && office.commemorations.length > 0,
      );
      expect(said.map(({ office }) => formatCivilDate(office.date))).toEqual(
        announced.map(({ office }) => formatCivilDate(office.date)),
      );
      return said.length;
    };
    // Jours où l'oracle des heures a des mémoires, en 2026 (hours-expected-counts.json).
    expect(countMemories('lauds')).toBe(110);
    expect(countMemories('vespers')).toBe(22);
    for (const id of OFFICE_HOURS.filter((hour) => hour !== 'lauds' && hour !== 'vespers')) {
      expect(countMemories(id)).toBe(0);
    }
  }, 300_000);

  test('veille de Noël : Laudes de la vigile, Complies du jour de Noël', () => {
    const date = parseCivilDate('2026-12-24');
    expect(computeHour(date, 'lauds', INPUT).office).toMatchObject({ file: 'Sancti/12-24', side: 2 });
    expect(computeHour(date, 'compline', INPUT).office).toMatchObject({ file: 'Sancti/12-25', side: 1 });
  });

  test('parenthèse dite dans le capitule de Sexte de l’Ascension ; aucune à Laudes ni à Vêpres de 2026', () => {
    const listParentheses = (hour: ComposedHour) =>
      listParenthesized(listItems(hour)).map(({ parentheses }) => parentheses);
    expect(listParentheses(computeHour(parseCivilDate('2026-05-14'), 'sext', INPUT))).toEqual(['said']);
    // Un texte qui entrerait ici se relit : sa parenthèse se dit, ou c'est une rubrique (docs/office.md, 11.7).
    const found = DAYS_OF_2026.flatMap((date) =>
      (['lauds', 'vespers'] as const).flatMap((hour) => listParentheses(computeHour(date, hour, INPUT))),
    );
    expect(found).toEqual([]);
  }, 300_000);

  test('parenthèses de Matines : dites, et dans les leçons seulement', () => {
    const found = DAYS_OF_2026.flatMap((date) =>
      listParenthesized(listItems(computeHour(date, 'matins', INPUT))),
    );
    // Aucune clé de la comparaison ne voit ce sens : 0 écart n'en dit rien. Relues une à une sur 2020-2050 (docs/office.md,
    // 11.7) : des incises du texte, et les lettres des Lamentations le 15 septembre ; aucune n'est une rubrique.
    expect(found.length).toBeGreaterThan(40);
    expect(new Set(found.map(({ parentheses }) => parentheses))).toEqual(new Set(['said']));
    const sections = found.flatMap(({ sources }) => sources.map(({ section }) => section));
    expect(sections.filter((section) => !/^Lectio\d+$/u.test(section))).toEqual([]);
  }, 300_000);

  test('l’explication ne dit « commun » que d’un commun : une fête reprise est nommée', () => {
    // Chez Divinum Officium, « ex Sancti/12-25 » se lit comme « ex C1 » : la phrase, elle, doit les distinguer.
    const phrases = [
      ...new Set(
        DAYS_OF_2026.flatMap((date) =>
          OFFICE_HOURS.flatMap((hour) => computeHour(date, hour, INPUT).explanation.steps.map(renderPhrase)),
        ),
      ),
    ];
    expect(phrases.filter((phrase) => /\{\w+\}/u.test(phrase))).toEqual([]);
    const listNamed = (pattern: RegExp): readonly string[] => [
      ...new Set(phrases.flatMap((phrase) => [...phrase.matchAll(pattern)].map(([, file]) => file!))),
    ];
    const commons = listNamed(/ du commun \((\S+)\)/gu);
    const citedOffices = listNamed(/(\S+), qu(?:e l’office (?:de ce jour|commémoré)|’il) reprend/gu);
    // « Commun » n'est jamais dit sans son fichier.
    expect(phrases.filter((phrase) => / commun\b(?! \()/u.test(phrase))).toEqual([]);
    expect(commons.filter((file) => !file.startsWith('Commune/'))).toEqual([]);
    expect(citedOffices.filter((file) => !/^\(?(?:Sancti|Tempora)\//u.test(file))).toEqual([]);
    expect(commons).toContain('Commune/C2');
    expect(citedOffices).toEqual(expect.arrayContaining(['Tempora/Pasc0-0', 'Sancti/12-25', 'Sancti/01-06']));
  }, 300_000);

  test('réglages courants : 25 heures de 2020-2050 s’écartent de la politique de fidélité, chacune par sa décision', () => {
    const FIDELITY = parseEngineSettings({ policy: 'divinum-officium' });
    const DAY_HOURS = OFFICE_HOURS.filter((hour) => !EVENING_HOURS.has(hour));
    const readText = (date: CivilDate, hour: OfficeHour, settings: EngineSettings) =>
      JSON.stringify(computeHour(date, hour, { ...INPUT, settings }).parts);
    const describeOffice = (date: CivilDate, hour: OfficeHour, settings: EngineSettings) =>
      JSON.stringify({ ...computeHourOffice(date, hour, INPUT.data, settings), explanation: null });
    /** Heures à relire : de Matines à None, l'office est celui de Laudes (Matines : l'Écriture en plus) ; à Complies, celui de Vêpres. */
    const listHoursToRead = (date: CivilDate): readonly OfficeHour[] => {
      const isChanged = (hour: OfficeHour) =>
        describeOffice(date, hour, INPUT.settings) !== describeOffice(date, hour, FIDELITY);
      return [
        ...(isChanged('matins') || isChanged('lauds') ? DAY_HOURS : []),
        ...(isChanged('vespers') ? EVENING_HOURS : []),
      ];
    };
    const changed = new Map<string, number>();
    for (let year = 2020; year <= 2050; year += 1) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
        const date = convertDayOfYearToDate(year, dayOfYear);
        for (const hour of listHoursToRead(date)) {
          const fidelity = readText(date, hour, FIDELITY);
          if (readText(date, hour, INPUT.settings) === fidelity) continue;
          // La décision du jour, remise seule à l'option de Divinum Officium, rend son texte.
          const decisionId = hour === 'vespers' ? 'sameClassConcurrence' : 'saturdayJanuary12Office';
          const restored = parseEngineSettings({ overrides: { [decisionId]: 'do' } });
          expect(readText(date, hour, restored), `${formatCivilDate(date)} ${hour}`).toBe(fidelity);
          changed.set(formatCivilDate(date), (changed.get(formatCivilDate(date)) ?? 0) + 1);
        }
      }
    }
    expect(Object.fromEntries(changed)).toEqual({
      '2030-01-12': 6,
      '2036-01-12': 6,
      '2038-07-01': 1,
      '2041-01-12': 6,
      '2047-01-12': 6,
    });
    expect([...changed.values()].reduce((sum, count) => sum + count, 0)).toBe(HOURS_CHANGED_BY_SETTINGS);
  }, 600_000);
});
