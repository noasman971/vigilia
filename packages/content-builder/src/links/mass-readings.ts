/**
 * Passages de la Bible lus ou chantés à la messe, formulaire par formulaire. Les messes sont composées, et non les fichiers lus à
 * plat : seules y sont celles que le missel de 1962 dit, avec les textes qu'elles prennent à un commun.
 */
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import type { MassLinkPart, MassReading } from '@vigilia/content-schema';
import {
  composeMass,
  countDaysInMonth,
  parseEngineSettings,
  planMass,
  type ComposedMass,
} from '@vigilia/liturgy-engine';
import { readReferences } from '@vigilia/text-markup';

/** Vingt-huit ans : chaque date y tombe tous les jours de la semaine. Au-delà de dix-huit ans, aucune messe de plus (mesuré). */
const YEARS = { first: 2026, last: 2053 } as const;
const SECTIONS: ReadonlySet<string> = new Set<MassLinkPart>([
  ...(['Lectio', 'Evangelium', 'Introitus', 'Graduale', 'Offertorium', 'Communio', 'Oratio'] as const),
]);

/** Chapitre de la Bible, « mt 5 », et ses lectures. */
export type MassReadings = ReadonlyMap<string, readonly MassReading[]>;

/** Textes d'une messe, chacun sous sa partie. */
const listParts = ({ prelude, sections, postMissam }: ComposedMass) => [
  ...sections.flatMap(({ section, text }) =>
    SECTIONS.has(section) ? [{ part: section as MassLinkPart, text }] : [],
  ),
  ...(prelude === null ? [] : [{ part: 'Prelude' as const, text: prelude.text }]),
  ...(postMissam === null ? [] : [{ part: 'Post Missam' as const, text: postMissam.text }]),
];

/**
 * Références d'un texte de la messe : les lignes « ! » qui en portent une. Une telle ligne n'est qu'une référence, comme une parenthèse
 * d'un livre : « Isa 49:1; 50:2 » y dit deux chapitres.
 */
const listReferences = (text: string) =>
  text
    .split('\n')
    .filter((line) => line.startsWith('!'))
    .flatMap((line) => readReferences(`(${line.slice(1)})`).read);

function* listDays() {
  for (let year = YEARS.first; year <= YEARS.last; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      for (let day = 1; day <= countDaysInMonth(year, month); day += 1) yield { year, month, day };
    }
  }
}

/** @param path Base publique de contenu (`content/build/public.sqlite`). */
export function listMassReadings(path: string): MassReadings {
  const database = openContentDatabase(path);
  try {
    const [data, texts] = [readCalendarData(database.rows), createTextLookup(database.rows)];
    const settings = parseEngineSettings({});
    const readings = new Map<string, Map<string, MassReading>>();
    for (const date of listDays()) {
      const plan = planMass(date, data, settings);
      for (const { massNumber, file } of plan.masses) {
        if (file === null) continue;
        for (const { part, text } of listParts(composeMass(plan, massNumber, data, texts, settings))) {
          for (const { book, chapter, verse, lastVerse } of listReferences(text)) {
            const key = `${book} ${chapter}`;
            const reading: MassReading = [file, part, verse, lastVerse];
            readings.set(key, (readings.get(key) ?? new Map()).set(reading.join('|'), reading));
          }
        }
      }
    }
    return new Map([...readings].map(([key, found]) => [key, [...found.values()]]));
  } finally {
    database.close();
  }
}
