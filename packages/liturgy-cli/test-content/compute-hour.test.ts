// Heures de bout en bout sur la base publique (phase 5 ; ADR 0010, sections 3 et 5) : d'une date à l'heure composée, avec
// l'office que le moteur choisit (`computeHour`). Complies de chaque jour d'une année : entières, sans absence, avec
// leurs sources. L'égalité avec Divinum Officium : `npm run liturgie:heures`. Aucun texte n'est écrit ici.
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

const listItems = ({ parts }: ComposedHour) =>
  parts.flatMap(({ blocks }) => blocks.flatMap(({ items }) => items));

/** Ce qui manque à une heure : partie pas assemblée, texte absent, texte sans source. */
function listGaps(hour: ComposedHour): string[] {
  const date = formatCivilDate(hour.office.date);
  const missing = hour.parts.filter(({ isAssembled }) => !isAssembled).map(({ key }) => `${date} ${key}`);
  const absences = listItems(hour).filter(({ kind }) => kind === 'absence');
  const unsourced = listItems(hour).filter((item) => 'sources' in item && item.sources.length === 0);
  return [
    ...missing,
    ...absences.map(() => `${date} : texte absent`),
    ...unsourced.map(() => `${date} : texte sans source`),
  ];
}

describe('computeHour', () => {
  test('Complies de chaque jour de 2026 : entières, sans absence, chaque texte avec sa source', () => {
    const days = Array.from({ length: 365 }, (_, index) => convertDayOfYearToDate(2026, index + 1));
    const hours = days.map((date) => computeHour(date, 'compline', INPUT));
    expect(hours.flatMap(listGaps)).toEqual([]);
    // Chaque heure dit quelque chose, et son office est celui du soir.
    expect(hours.filter((hour) => listItems(hour).length === 0)).toEqual([]);
    expect(hours.filter(({ office }) => office.side === 2)).toEqual([]);
    expect(new Set(hours.map(({ office }) => office.side))).toEqual(new Set([1, 3]));
  }, 300_000);

  test('veille de Noël : Laudes de la vigile, Complies du jour de Noël', () => {
    const date = parseCivilDate('2026-12-24');
    expect(computeHour(date, 'lauds', INPUT).office).toMatchObject({ file: 'Sancti/12-24', side: 2 });
    expect(computeHour(date, 'compline', INPUT).office).toMatchObject({ file: 'Sancti/12-25', side: 1 });
  });

  test('parenthèse dite dans le capitule de Sexte de l’Ascension ; aucune à Laudes ni à Vêpres de 2026', () => {
    const listParentheses = (hour: ComposedHour) =>
      listItems(hour).flatMap((item) =>
        item.kind === 'text' && item.text.includes('(') ? [item.parentheses] : [],
      );
    expect(listParentheses(computeHour(parseCivilDate('2026-05-14'), 'sext', INPUT))).toEqual(['said']);
    // Un texte qui entrerait ici se relit : sa parenthèse se dit, ou c'est une rubrique (docs/office.md, 11.7).
    const days = Array.from({ length: 365 }, (_, index) => convertDayOfYearToDate(2026, index + 1));
    const found = days.flatMap((date) =>
      (['lauds', 'vespers'] as const).flatMap((hour) => listParentheses(computeHour(date, hour, INPUT))),
    );
    expect(found).toEqual([]);
  }, 300_000);

  test('les autres heures : une partie que personne n’a écrite se voit, sans texte inventé', () => {
    const date = parseCivilDate('2026-10-07');
    for (const hour of OFFICE_HOURS) {
      const { office, parts } = computeHour(date, hour, INPUT);
      expect(office.hour).toBe(hour);
      const unwritten = parts.filter(({ isAssembled }) => !isAssembled);
      expect(unwritten.flatMap(({ blocks }) => blocks)).toEqual([]);
    }
  });
});
