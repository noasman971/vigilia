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

type SaidPart = { readonly part: MassLinkPart; readonly text: string; readonly source: string };

/** Textes d'une messe, chacun sous sa partie, et le fichier d'où il vient. */
const listParts = ({ file, prelude, sections, postMissam }: ComposedMass & { file: string }): SaidPart[] => [
  ...sections.flatMap(({ section, text, sources }) =>
    SECTIONS.has(section) ? [{ part: section as MassLinkPart, text, source: sources[0]?.file ?? file }] : [],
  ),
  ...(prelude === null ? [] : [{ part: 'Prelude' as const, text: prelude.text, source: file }]),
  ...(postMissam === null ? [] : [{ part: 'Post Missam' as const, text: postMissam.text, source: file }]),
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

/** Lecture d'un formulaire, avant le tri des reprises. */
type FoundReading = { readonly chapter: string; readonly reading: MassReading; readonly source: string };

/**
 * Une férie redit la messe du dimanche : elle ne se répète pas six fois dans la liste. Quand le dimanche lui-même n'a jamais ce
 * formulaire (le premier après la Pentecôte cède à la Trinité), la première férie qui le prend reste seule. Un texte pris à un commun
 * reste sous chaque fête.
 */
function dropRepeated(found: readonly FoundReading[]): readonly FoundReading[] {
  const formularies = new Set(found.map(({ reading: [file] }) => file));
  const first = new Map<string, string>();
  return found.filter(({ reading: [file], source }) => {
    if (source === file || !/^(?:Tempora|Sancti)\//u.test(source)) return true;
    if (formularies.has(source)) return false;
    if (!first.has(source)) first.set(source, file);
    return first.get(source) === file;
  });
}

function groupByChapter(found: readonly FoundReading[]): MassReadings {
  const chapters = new Map<string, Map<string, MassReading>>();
  for (const { chapter, reading } of found) {
    chapters.set(chapter, (chapters.get(chapter) ?? new Map()).set(reading.join('|'), reading));
  }
  return new Map([...chapters].map(([key, readings]) => [key, [...readings.values()]]));
}

/** @param path Base publique de contenu (`content/build/public.sqlite`). */
export function listMassReadings(path: string): MassReadings {
  const database = openContentDatabase(path);
  try {
    const [data, texts] = [readCalendarData(database.rows), createTextLookup(database.rows)];
    const settings = parseEngineSettings({});
    const found = new Map<string, FoundReading>();
    for (const date of listDays()) {
      const plan = planMass(date, data, settings);
      for (const { massNumber, file } of plan.masses) {
        if (file === null) continue;
        const mass = { ...composeMass(plan, massNumber, data, texts, settings), file };
        for (const { part, text, source } of listParts(mass)) {
          for (const { book, chapter, verse, lastVerse } of listReferences(text)) {
            const reading: MassReading = [file, part, verse, lastVerse];
            const place = `${book} ${chapter}`;
            found.set([place, ...reading].join('|'), { chapter: place, reading, source });
          }
        }
      }
    }
    return groupByChapter(dropRepeated([...found.values()]));
  } finally {
    database.close();
  }
}
