// Lecteur des textes de l'office (phase 5, lot L4) sur la base publique : chaque renvoi gardé d'un fichier du
// calendrier général se résout, à chaque heure et chaque férie de sa saison ; et la liste des conditions que lit
// l'office n'a pas changé (ADR 0010, section 4.3 : une condition nouvelle doit être signalée, car
// `tempore` et `die` changent dès Vêpres, et seules les branches de la table des tests sans base sont éprouvées).
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  createExplanationRecorder,
  parseCivilDate,
  parseEngineSettings,
  type DayOfWeek,
} from '@vigilia/liturgy-engine';
// Lecteur interne du moteur : les parties de l'heure (lots L6 et suivants) s'en servent, pas l'app.
import type { OfficeTextDay } from '../../liturgy-engine/src/office/texts/office-day.ts';
import { createOfficeTexts, readFileText } from '../../liturgy-engine/src/office/texts/office-texts.ts';
import { expandInsertedReferences } from '../../liturgy-engine/src/office/texts/inserted-references.ts';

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
const settings = parseEngineSettings({ policy: 'divinum-officium' });

/** Propres locaux (`Sancti/Bavaria/…`, `Commune/Votiva/…`) : hors de la phase 5 (ADR 0010, section 2). */
const LOCAL_FILE = /^(?:Sancti|Tempora|Commune)\/[^/]+\//;

/** Sections que seule la messe lit (un fichier `C…` de l'office lui sert aussi). */
const MASS_ONLY_SECTION = /^(?:Introitus|Graduale|Tractus|Offertorium|Communio|Secreta|Postcommunio)/;

type OfficeRow = {
  readonly file: string;
  readonly section: string;
  readonly condition: string;
  readonly text: string;
};

/**
 * Conditions des fichiers du calendrier général dont la valeur dépend de l'heure : sujets `tempore` et `die` (jugés
 * autrement à Vêpres et à Complies) et `ad`. Autres rits et repas compris : une condition est relevée où qu'elle soit.
 */
const HOUR_DEPENDENT_CONDITION = /\b(?:tempore|die|ad)\b/i;

/**
 * Conditions connues, relevées le 24 décembre 2026. Une condition nouvelle : chercher sa branche dans
 * `text-conditions.ts` (`computeTempusId`, `computeDayNameForCondition`), l'ajouter à la table du soir de
 * `liturgy-engine/test/text/text-conditions.test.ts` si elle n'y est pas, puis l'écrire ici.
 */
const KNOWN_CONDITIONS: readonly string[] = [
  'ad missam',
  'die Baptismatis Domini',
  'die in Cœna Domini',
  'die in Parasceve',
  'sed communi Summorum Pontificum et ad missam',
  'sed die Bernardi',
  'sed die Epiphaniæ aut rubrica 196 aut rubrica 1955 aut rubrica altovadensis omittitur',
  'sed die Epiphaniæ dicitur',
  'sed die Nativitatis et rubrica Praedicatorum omittitur',
  'sed die Sabbato Sancto',
  'sed die Tridui Sacri',
  'sed die in Cœna Domini aut die in Parasceve aut die Sabbato Sancto',
  'sed feria 5 et ad Vespera',
  'sed rubrica cisterciensis et die Tridui Sacri omittitur',
  'sed tempore Nativitatis',
  'sed tempore Nativitatis aut tempore Epiphaniæ aut tempore post Epiphaniam aut tempore Septuagesimæ dicitur',
  'sed tempore Octava Ascensionis',
  'sed tempore Octava Paschæ',
  'sed tempore Octava Paschæ aut tempore post Octavam Paschæ',
  'sed tempore Octava Pentecostes',
  'sed tempore Paschali',
  'sed tempore Passionis',
  'sed tempore paschali',
  'sed tempore post Epiphaniam aut Septuagesimæ aut Quadragesimæ aut Passionis dicitur',
  'sed tempore post partum loco horum versuum dicuntur',
  'sed tempore post septuagesimam',
  'tempore Adventus',
  'tempore paschali',
  'tempore paschali nisi feria 1',
  'tempore post Septuagesimam',
];

/** Textes latins de l'office dont le texte dépend du jour, ou qui ont une variante. */
const rows: readonly OfficeRow[] = database.rows
  .all(
    "SELECT file, section, variant_condition, is_day_dependent, content FROM texts WHERE domain = 'horas' " +
      "AND language = 'la' AND (is_day_dependent = 1 OR variant_condition <> '')",
  )
  .map((row) => ({
    file: String(row.file),
    section: String(row.section),
    condition: String(row.variant_condition),
    text: row.is_day_dependent === 1 ? String(row.content) : '',
  }))
  .filter(({ file }) => !LOCAL_FILE.test(file));

/** Conditions d'une section : celle de sa variante, et celles qui ouvrent ses lignes. */
function listConditions({ condition, text }: OfficeRow): readonly string[] {
  return [condition, ...Array.from(text.matchAll(/^\s*\((.*?)\)/gmu), (match) => match[1]!)];
}

/** Un temps de l'année où lire un fichier : semaine et jour civil plausibles. */
type SeasonContext = { readonly week: string; readonly date: string };

const PASCHAL: SeasonContext = { week: 'Pasc2', date: '2026-04-21' };
const PER_ANNUM: SeasonContext = { week: 'Pent06', date: '2026-07-07' };

/** Temps où un fichier peut être dit : jamais une fête de décembre au temps pascal. */
function listSeasonContexts(file: string): readonly SeasonContext[] {
  const week = /^Tempora\/([A-Z][A-Za-z]*\d+)/.exec(file)?.[1];
  if (week !== undefined) return [{ week, date: week.startsWith('Pasc') ? PASCHAL.date : PER_ANNUM.date }];
  if (/^Commune\/C[1-3].*p$|Pasc/.test(file)) return [PASCHAL];
  const day = /^Sancti\/(\d\d-\d\d)/.exec(file)?.[1];
  if (day === undefined) return [PASCHAL, PER_ANNUM];
  // Temps pascal : du 22 mars au plus tôt au 19 juin au plus tard.
  const date = day === '02-29' ? '2028-02-29' : `2026-${day}`;
  const perAnnum = { week: PER_ANNUM.week, date };
  return day >= '03-22' && day <= '06-19' ? [{ week: PASCHAL.week, date }, perAnnum] : [perAnnum];
}

/** Heures lues : Matines, Laudes, premières et secondes Vêpres. */
const HOURS = [
  ['matins', 2],
  ['lauds', 2],
  ['vespers', 1],
  ['vespers', 3],
] as const;

/** Lit une section comme l'heure la lirait, renvois des mémoires compris. */
function readAtHour(row: OfficeRow, season: SeasonContext, dayOfWeek: number, hour: (typeof HOURS)[number]) {
  const day: OfficeTextDay = {
    date: parseCivilDate(season.date),
    dayOfWeek: dayOfWeek as DayOfWeek,
    hour: hour[0],
    side: hour[1],
    week: season.week,
    monthWeek: null,
    file: row.file,
    title: '',
    rule: '',
    commune: null,
    commemorated: null,
    commemorationTitle: '',
    scriptureFile: null,
    votive: 'Hodie',
  };
  const decisions = { settings, recorder: createExplanationRecorder() };
  const opened = createOfficeTexts(day, { data, texts, decisions });
  const found = readFileText(opened, row.file, row.section);
  if (found === null || !row.section.includes('Commemoratio')) return found?.text ?? '';
  return expandInsertedReferences(opened, found, hour[1]).text;
}

/** Ce que rend une section, à chaque heure et chaque férie de ses saisons, chacune avec son repère. */
function listReadings(row: OfficeRow): readonly (readonly [label: string, text: string])[] {
  return listSeasonContexts(row.file).flatMap((season) =>
    HOURS.flatMap((hour) =>
      [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
        const label = `${row.file} [${row.section}] ${season.week} ${hour.join(' ')} férie ${dayOfWeek}`;
        return [label, readAtHour(row, season, dayOfWeek, hour)] as const;
      }),
    ),
  );
}

/** Lignes qui gardent un renvoi, ou la marque d'une cible absente. */
function listUnresolved(row: OfficeRow): readonly string[] {
  return listReadings(row).flatMap(([label, text]) =>
    text
      .split('\n')
      .filter((line) => /⟦manquant|@/.test(line))
      .map((line) => `${label} : ${line}`),
  );
}

describe("renvois gardés que lit l'office", () => {
  const kept = rows.filter(({ section, text }) => /@/.test(text) && !MASS_ONLY_SECTION.test(section));

  test('aucun ne reste sans réponse', { timeout: 120_000 }, () => {
    expect(kept.length).toBeGreaterThan(100);
    expect(kept.flatMap(listUnresolved)).toEqual([]);
  });

  test('et chacun rend un texte au moins une fois', { timeout: 120_000 }, () => {
    const silent = kept.filter((row) => listReadings(row).every(([, text]) => text === ''));
    expect(silent.map(({ file, section, condition }) => `${file} [${section}] ${condition}`)).toEqual([]);
  });
});

describe("conditions que lit l'office", () => {
  test('aucune condition nouvelle sur le temps, le jour ou l’heure', () => {
    const found = new Set(rows.flatMap(listConditions).filter((text) => HOUR_DEPENDENT_CONDITION.test(text)));
    expect([...found].sort()).toEqual([...KNOWN_CONDITIONS].sort());
  });
});
