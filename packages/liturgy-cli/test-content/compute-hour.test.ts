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
  formatCivilDate,
  OFFICE_HOURS,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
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
});
