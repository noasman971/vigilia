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
 * Heures de 2020-2050 dont le texte change des réglages du 25 décembre 2026 à la politique de fidélité. Les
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
    // Politique de fidélité : les nombres sont ceux de l'oracle, quel que soit le réglage courant.
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const countMemories = (id: OfficeHour): number => {
      const hours = DAYS_OF_2026.map((date) => computeHour(date, id, { ...INPUT, settings }));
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
    // Aucune clé de la comparaison ne voit ce sens : 0 écart n'en dit rien. Relues une à une sur 2020-2050, 67 incises
    // distinctes en 1 942 endroits (docs/office.md, 11.7) : le texte lui-même, et les lettres des Lamentations le 15
    // septembre ; aucune n'est une rubrique.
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
});

/** Heure dont le texte change, et la décision qui, remise seule à l'option de Divinum Officium, rend son texte. */
type ChangedHour = {
  readonly date: string;
  readonly hour: OfficeHour;
  readonly decisionId: string | undefined;
};

/**
 * Heures dont le texte change avec ces options. Une décision que l'heure ne consulte pas ne peut rien y changer : l'heure est
 * relue dès que son office **ou ses textes** en consultent une, même si l'office reste le même.
 * @param overrides Options à la place de celles de Divinum Officium.
 * @param years Années.
 */
function listChangedHours(overrides: EngineSettings['overrides'], years: readonly number[]): ChangedHour[] {
  const compute = (date: CivilDate, hour: OfficeHour, options: EngineSettings['overrides']) =>
    computeHour(date, hour, {
      ...INPUT,
      settings: parseEngineSettings({ policy: 'divinum-officium', overrides: options }),
    });
  const readText = ({ parts }: ComposedHour) => JSON.stringify(parts);
  const ids = Object.keys(overrides) as (keyof typeof overrides)[];
  return years.flatMap((year) =>
    Array.from({ length: countDaysInYear(year) }, (_, index) =>
      convertDayOfYearToDate(year, index + 1),
    ).flatMap((date) =>
      OFFICE_HOURS.flatMap((hour) => {
        const fidelity = compute(date, hour, {});
        const decisions = [...fidelity.office.explanation.decisions, ...fidelity.explanation.decisions];
        const consulted = ids.filter((id) => decisions.some(({ decisionId }) => decisionId === id));
        const text = readText(fidelity);
        if (consulted.length === 0 || readText(compute(date, hour, overrides)) === text) return [];
        const decisionId = consulted.find(
          (id) => readText(compute(date, hour, { ...overrides, [id]: 'do' })) === text,
        );
        return [{ date: formatCivilDate(date), hour, decisionId }];
      }),
    ),
  );
}

describe('ce que les options du registre changent au texte des heures', () => {
  test('une option qui ne change que le texte est vue, l’office restant le même', () => {
    const changed = listChangedHours({ easterOctaveNuncDimittis: 'no-antiphon' }, [2026]);
    expect(changed.map(({ date }) => date)).toEqual(
      ['05', '06', '07', '08', '09', '10'].map((day) => `2026-04-${day}`),
    );
    expect(new Set(changed.map(({ hour, decisionId }) => `${hour} ${decisionId}`))).toEqual(
      new Set(['compline easterOctaveNuncDimittis']),
    );
  }, 60_000);

  test('réglages du 25 décembre 2026 : 25 heures de 2020-2050 changent, chacune par sa décision', () => {
    // Toutes les options d'alors qui ne sont pas celles de Divinum Officium, parmi les décisions qu'une heure consulte ;
    // écrites ici, et non lues au registre : une réponse du propriétaire ne fait pas échouer ce test.
    const changed = listChangedHours(
      {
        saturdayJanuary12Office: 'saturday-office',
        sameClassConcurrence: 'preceding-day',
        commemorationOrder: 'precedence-table',
        missionSundayCollect: 'sub-unica',
        dedicationFeasts: 'all-dedications',
        dayColorSource: 'office-and-mass',
        triduumOfficeColor: 'violet',
        pentecostVigilOfficeColor: 'white-until-mass',
        roseVestments: 'violet-or-rose',
      },
      Array.from({ length: 31 }, (_, index) => 2020 + index),
    );
    const january = ['2030', '2036', '2041', '2047'].flatMap((year) =>
      OFFICE_HOURS.filter((hour) => !EVENING_HOURS.has(hour)).map((hour) => ({
        date: `${year}-01-12`,
        hour,
        decisionId: 'saturdayJanuary12Office',
      })),
    );
    const july = { date: '2038-07-01', hour: 'vespers', decisionId: 'sameClassConcurrence' };
    expect(changed.toSorted((a, b) => a.date.localeCompare(b.date))).toEqual(
      [...january, july].toSorted((a, b) => a.date.localeCompare(b.date)),
    );
    expect(changed).toHaveLength(HOURS_CHANGED_BY_SETTINGS);
  }, 600_000);
});
