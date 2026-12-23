// Cas limites de l'ADR 0008, section 10.3 (lot P16), sur la base publique : chaque date que donne le
// tableau, et chaque jour des lignes « chaque année » ou comptées (26 et 28 décembre, dimanches des
// Missions, 18 mai, mercredis des Quatre-Temps de septembre, 13 jours de S. Matthieu aux Quatre-Temps,
// 12 dimanches du 29 au 31 décembre, 8 jours des Rogations). Sous la politique `divinum-officium`, les
// valeurs attendues sont celles de Divinum Officium, relevées le 11 décembre 2026 dans l'oracle calculé le
// 10 décembre 2026 (commit de DO 12159e7156102b5c1aad29c612beab281ea96ec5, win32-x64, `npm run
// liturgie:oracle -- --from 2020 --to 2050 --propers`), notées en dur sous la forme de la clé de la
// comparaison (`tools/reference/src/liturgy/comparable-day.ts`), pas telles que DO les écrit :
// - fichiers normalisés (`normalizeFileName` : sans « .txt », « Dossier/../ » résolu) ;
// - couleurs ramenées aux couleurs liturgiques (`mapDivinumOfficiumColor` : `black` et `blue` → blanc,
//   `grey` → noir, `purple` → violet, `deeppink` → rose) ;
// - mémoires sous leur identifiant (`commemoration-key.ts`) : suffixe de messe `m<n>` ôté,
//   `Tempora/PentEpi<n>` écrit `Tempora/Epi<n>`, alias (`Sancti/12-26` → `Tempora/Nat26`,
//   `Tempora/10-DUP` et `Commune/Propaganda` → `pro-fidei-propagatione`, `Sancti/04-25` →
//   `litaniae-majores`), autre texte inclus suffixé `#Commemoratio`, vigile `#Vigilia`.
// Seule la forme de la Propagation de la foi (`prop:`) n'est pas une clé de l'oracle : sous
// `divinum-officium`, c'est la mémoire que décrit le registre (`missionSundayCollect`, « Comportement de
// DO ») ; son effet se lit dans les mémoires de l'oracle (dite, ou perdue derrière S. Luc le 18 octobre),
// et l'oraison est comparée par `liturgie:comparer` (`missa.propers.Oratio`). Sous la politique
// `written-rubrics`, mêmes valeurs, sauf les jours notés (`written`) : l'issue d'une lecture écrite,
// attribuée à une décision consultée ce jour-là. Seule exception : la coquille de DO du 3 février
// (`divinum-officium-bug`), où Vigilia s'écarte de DO sous les deux politiques. Les rangs (féries du 17
// au 23 décembre, Triduum) et la semaine `093` ont leurs propres tests, plus bas.
//
// La politique `current` (registre lu tel qu'il est) rend les valeurs de `written-rubrics` tant
// qu'aucune décision consultée ce jour-là n'y est réglée autrement. Une réponse du propriétaire qui
// retient une autre option ne demande donc aucun changement ici : les jours où elle est consultée ne
// sont plus contrôlés sous `current` (`listSettledOtherwise`) ; l'option a son exemple dans
// `rubric-decisions.test.ts`, et la comparaison attribue ses écarts.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayOfWeek,
  computeDayOfYear,
  computeEasterDate,
  computeFirstAdventSunday,
  computeLiturgicalDay,
  computeTemporalKey,
  convertDayOfYearToDate,
  describeCurrentOption,
  findRubricDecision,
  formatVestmentColor,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  selectPolicyOption,
  type AppliedDecision,
  type EngineSettingsInput,
  type MassPlan,
  type PlannedMass,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancer d'abord « npm run contenu:construire ».`,
  );
}
const database = openContentDatabase(PUBLIC_DATABASE_PATH);
const data = readCalendarData(database.rows);
afterAll(() => database.close());

/**
 * Clés d'un jour, sous une forme courte. Office : « temporal gagnant classe couleur [mémoires de
 * Laudes] ». Messe : « temporal gagnant G|- C|- préface [full-text] [coronatio] [prop:<forme>]
 * [mémoires] couleur » (G : Gloria ; C : Credo ; « - » : absent ; « . » : non calculé, messe « Full
 * text » ; `prop` : forme de la Propagation de la foi, dimanche des Missions seulement).
 */
type DayKeys = { readonly office: string; readonly masses: readonly string[] };

/** Office d'un jour, sous la forme de `DayKeys`. */
function describeOffice(date: string, settings: EngineSettingsInput): string {
  const day = computeLiturgicalDay(parseCivilDate(date), data, parseEngineSettings(settings));
  const laudes = day.laudesCommemorations.map((item) => item.id).join(',');
  const parts = [day.temporalKey, day.office.precedence.winnerFile, day.office.liturgicalClass.label];
  return `${parts.join(' ')} ${formatVestmentColor(day.color)} [${laudes}]`;
}

/** Gloria ou Credo : la lettre, « - » (omis), ou « . » (`null` : rien n'en est dit). */
function describeSaid(value: boolean | null, letter: string): string {
  if (value === null) return '.';
  return value ? letter : '-';
}

/** Une messe du plan, sous la forme de `DayKeys`. */
function describeMass(plan: MassPlan, mass: PlannedMass): string {
  const parts = [
    plan.temporalKey,
    mass.file,
    describeSaid(mass.gloria, 'G'),
    describeSaid(mass.credo, 'C'),
    mass.preface ?? '-',
    ...(mass.isFullText ? ['full-text'] : []),
    ...(mass.coronation === null ? [] : ['coronatio']),
    ...(mass.propagation === null ? [] : [`prop:${mass.propagation}`]),
    `[${mass.commemorations.map((item) => item.id).join(',')}]`,
    formatVestmentColor(mass.color),
  ];
  return parts.join(' ');
}

/** Clés d'un jour sous des réglages. */
function describeDay(date: string, settings: EngineSettingsInput): DayKeys {
  const plan = planMass(parseCivilDate(date), data, parseEngineSettings(settings));
  return {
    office: describeOffice(date, settings),
    masses: plan.masses.map((mass) => describeMass(plan, mass)),
  };
}

/** Clés d'un jour sur une ligne : « date | office | messe 1 | messe 2… ». */
function describeDayLine(date: string, settings: EngineSettingsInput): string {
  const keys = describeDay(date, settings);
  return [date, keys.office, ...keys.masses].join(' | ');
}

/** Date d'une ligne « date | office | messes ». */
const readLineDate = (line: string): string => line.slice(0, 10);

/** Décisions consultées un jour sous une politique (office, plan et chaque messe). */
function listConsultedDecisions(date: string, policy: string): string[] {
  const settings = parseEngineSettings({ policy });
  const day = computeLiturgicalDay(parseCivilDate(date), data, settings);
  const plan = planMass(parseCivilDate(date), data, settings);
  const applied: AppliedDecision[] = [
    ...day.explanation.decisions,
    ...plan.explanation.decisions,
    ...plan.masses.flatMap((mass) => mass.explanation.decisions),
  ];
  return [...new Set(applied.map((decision) => decision.decisionId))];
}

/** Décisions consultées un jour que le registre règle aujourd'hui autrement que `written-rubrics`. */
function listSettledOtherwise(date: string): string[] {
  return listConsultedDecisions(date, 'current').filter((id) => {
    const decision = findRubricDecision(id);
    if (decision === null) throw new Error(`Décision absente du registre : ${id}.`);
    return describeCurrentOption(decision) !== selectPolicyOption(decision, 'written-rubrics');
  });
}

/**
 * Jours où une décision doit être consultée : chaque jour de la ligne, chaque jour sauf le dimanche,
 * ou une liste.
 */
type DecisionDays = 'every-day' | 'except-sundays' | readonly string[];

/** Une ligne du tableau de l'ADR 0008, section 10.3. */
type EdgeRow = {
  /** Un jour par entrée, « date | office | messe 1 | messe 2… » : valeurs de DO (normalisées). */
  readonly divinumOfficium: readonly string[];
  /** Jours où une lecture écrite (politique `written-rubrics`) s'écarte de DO, sous la même forme. */
  readonly written?: readonly string[];
  /**
   * Décisions consultées : celles que nomme l'ADR, et celles auxquelles chaque écart de `written` est
   * attribué (options divergentes ce jour-là).
   */
  readonly decisions?: Readonly<Record<string, DecisionDays>>;
};

/** Décisions qu'une ligne attend consultées un jour. */
function listExpectedDecisions(row: EdgeRow, date: string): string[] {
  const isSunday = computeDayOfWeek(parseCivilDate(date)) === 0;
  return Object.entries(row.decisions ?? {})
    .filter(([, days]) => {
      if (days === 'every-day') return true;
      if (days === 'except-sundays') return !isSunday;
      return days.includes(date);
    })
    .map(([id]) => id);
}

/** Ligne des Quatre-Temps de septembre (semaine `093`, test à part). */
const EMBER_ROW_TITLE =
  'Quatre-Temps de septembre : mercredis du 18 au 24 (semaine 093), S. Matthieu un jour des Quatre-Temps';

/**
 * Cas de l'ADR 0008, section 10.3, rangés par ligne du tableau. Relevés le 11 décembre 2026 par un
 * script jetable, hors du dépôt : valeurs de DO lues dans l'oracle (`.cache/reference/liturgy/oracle/`)
 * et normalisées par `toComparableOffice` et `toComparableMass`, puis confrontées au moteur.
 */
const EDGE_ROWS: Readonly<Record<string, EdgeRow>> = {
  'Pâques le 25 mars : Annonciation le lundi 2 avril, S. Joseph le mardi 3 (T11, T12)': {
    divinumOfficium: [
      '2035-03-25 | Pasc0-0 Tempora/Pasc0-0 I. classis white [] | Pasc0-0 Tempora/Pasc0-0 G C Pasch [] white',
      '2035-04-02 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2035-04-03 | Pasc1-2 Sancti/03-19 I. classis white [] | Pasc1-2 Sancti/03-19 G C Joseph [] white',
      '2046-03-25 | Pasc0-0 Tempora/Pasc0-0 I. classis white [] | Pasc0-0 Tempora/Pasc0-0 G C Pasch [] white',
      '2046-04-02 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2046-04-03 | Pasc1-2 Sancti/03-19 I. classis white [] | Pasc1-2 Sancti/03-19 G C Joseph [] white',
    ],
    decisions: { annunciationAndJosephAfterEaster: 'every-day' },
  },
  'Pâques le 31 mars : S. Joseph gardé le 19 mars, Annonciation transférée au lundi 8 avril': {
    divinumOfficium: [
      '2024-03-19 | Quad5-2 Sancti/03-19 I. classis white [Tempora/Quad5-2] | Quad5-2 Sancti/03-19 G C Joseph [Tempora/Quad5-2] white',
      '2024-03-25 | Quad6-1 Tempora/Quad6-1 I. classis violet [] | Quad6-1 Tempora/Quad6-1 - - Quad5 [] violet',
      '2024-04-08 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
    ],
  },
  'Pâques tardive : litanies le mardi 27 avril (T13)': {
    divinumOfficium: [
      '2038-04-27 | Pasc0-2 Tempora/Pasc0-2 Dies Octavæ I. classis white [] | Pasc0-2 Tempora/Pasc0-2 G C Pasch [] white',
    ],
    written: [
      '2038-04-27 | Pasc0-2 Tempora/Pasc0-2 Dies Octavæ I. classis white [] | Pasc0-2 Tempora/Pasc0-2 G C Pasch [litaniae-majores] white',
    ],
    decisions: { rogationsGreaterLitanies: 'every-day' },
  },
  'Année bissextile : clé du sanctoral, S. Matthias le 25 février': {
    divinumOfficium: [
      '2024-02-24 | Quad1-6 Tempora/Quad1-6 II. classis violet [] | Quad1-6 Tempora/Quad1-6 - - Quad [] violet | Quad1-6 Tempora/Quad1-6 - - Quad [] violet',
      '2024-02-25 | Quad2-0 Tempora/Quad2-0 I. classis violet [] | Quad2-0 Tempora/Quad2-0 - C Quad [] violet',
      '2024-02-26 | Quad2-1 Tempora/Quad2-1 III. classis violet [] | Quad2-1 Tempora/Quad2-1 - - Quad [] violet',
      '2024-02-27 | Quad2-2 Tempora/Quad2-2 III. classis violet [] | Quad2-2 Tempora/Quad2-2 - - Quad [] violet',
      '2024-02-28 | Quad2-3 Tempora/Quad2-3 III. classis violet [Sancti/02-27] | Quad2-3 Tempora/Quad2-3 - - Quad [Sancti/02-27] violet',
      '2024-02-29 | Quad2-4 Tempora/Quad2-4 III. classis violet [] | Quad2-4 Tempora/Quad2-4 - - Quad [] violet',
      '2048-02-24 | Quad1-1 Tempora/Quad1-1 III. classis violet [] | Quad1-1 Tempora/Quad1-1 - - Quad [] violet',
      '2048-02-25 | Quad1-2 Sancti/02-24 II. classis red [Tempora/Quad1-2] | Quad1-2 Sancti/02-24 G C Apostolis [Tempora/Quad1-2] red',
      '2048-02-26 | Quad1-3 Tempora/Quad1-3 II. classis violet [] | Quad1-3 Tempora/Quad1-3 - - Quad [] violet',
      '2048-02-27 | Quad1-4 Tempora/Quad1-4 III. classis violet [] | Quad1-4 Tempora/Quad1-4 - - Quad [] violet',
      '2048-02-28 | Quad1-5 Tempora/Quad1-5 II. classis violet [Sancti/02-27] | Quad1-5 Tempora/Quad1-5 - - Quad [Sancti/02-27] violet',
      '2048-02-29 | Quad1-6 Tempora/Quad1-6 II. classis violet [] | Quad1-6 Tempora/Quad1-6 - - Quad [] violet | Quad1-6 Tempora/Quad1-6 - - Quad [] violet',
    ],
  },
  'Annonciation empêchée (T11)': {
    divinumOfficium: [
      '2027-03-25 | Quad6-4 Tempora/Quad6-4r I. classis white [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
      '2027-04-05 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2029-03-25 | Quad6-0 Tempora/Quad6-0r I. classis violet [] | Quad6-0 Tempora/Quad6-0r - C Quad5 [] violet',
      '2029-04-09 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2032-03-25 | Quad6-4 Tempora/Quad6-4r I. classis white [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
      '2032-04-05 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2040-03-25 | Quad6-0 Tempora/Quad6-0r I. classis violet [] | Quad6-0 Tempora/Quad6-0r - C Quad5 [] violet',
      '2040-04-09 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
      '2043-03-25 | Quad6-3 Tempora/Quad6-3 I. classis violet [] | Quad6-3 Tempora/Quad6-3 - - Quad5 [] violet',
      '2043-04-06 | Pasc1-1 Sancti/03-25 I. classis white [] | Pasc1-1 Sancti/03-25 G C Maria [] white',
    ],
    written: [
      '2027-03-25 | Quad6-4 Tempora/Quad6-4r I. classis violet [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
      '2032-03-25 | Quad6-4 Tempora/Quad6-4r I. classis violet [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
    ],
    decisions: {
      triduumOfficeColor: ['2027-03-25', '2032-03-25'],
      massNumbersShown: ['2027-03-25', '2032-03-25'],
    },
  },
  'S. Joseph empêché, par un dimanche ou par la Semaine sainte (T12)': {
    divinumOfficium: [
      '2023-03-19 | Quad4-0 Tempora/Quad4-0 I. classis rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] rose',
      '2023-03-20 | Quad4-1 Sancti/03-19 I. classis white [Tempora/Quad4-1] | Quad4-1 Sancti/03-19 G C Joseph [Tempora/Quad4-1] white',
      '2028-03-19 | Quad3-0 Tempora/Quad3-0 I. classis violet [] | Quad3-0 Tempora/Quad3-0 - C Quad [] violet',
      '2028-03-20 | Quad3-1 Sancti/03-19 I. classis white [Tempora/Quad3-1] | Quad3-1 Sancti/03-19 G C Joseph [Tempora/Quad3-1] white',
      '2034-03-19 | Quad4-0 Tempora/Quad4-0 I. classis rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] rose',
      '2034-03-20 | Quad4-1 Sancti/03-19 I. classis white [Tempora/Quad4-1] | Quad4-1 Sancti/03-19 G C Joseph [Tempora/Quad4-1] white',
      '2045-03-19 | Quad4-0 Tempora/Quad4-0 I. classis rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] rose',
      '2045-03-20 | Quad4-1 Sancti/03-19 I. classis white [Tempora/Quad4-1] | Quad4-1 Sancti/03-19 G C Joseph [Tempora/Quad4-1] white',
      '2035-03-19 | Quad6-1 Tempora/Quad6-1 I. classis violet [] | Quad6-1 Tempora/Quad6-1 - - Quad5 [] violet',
      '2046-03-19 | Quad6-1 Tempora/Quad6-1 I. classis violet [] | Quad6-1 Tempora/Quad6-1 - - Quad5 [] violet',
    ],
    written: [
      '2023-03-19 | Quad4-0 Tempora/Quad4-0 I. classis violet-or-rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] violet-or-rose',
      '2034-03-19 | Quad4-0 Tempora/Quad4-0 I. classis violet-or-rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] violet-or-rose',
      '2045-03-19 | Quad4-0 Tempora/Quad4-0 I. classis violet-or-rose [] | Quad4-0 Tempora/Quad4-0 - C Quad [] violet-or-rose',
    ],
    decisions: {
      roseVestments: ['2023-03-19', '2034-03-19', '2045-03-19'],
      annunciationAndJosephAfterEaster: ['2035-03-19', '2046-03-19'],
    },
  },
  '8 décembre un dimanche : Immaculée avant le IIe dimanche de l’Avent': {
    divinumOfficium: [
      '2024-12-08 | Adv2-0 Sancti/12-08 I. classis white [Tempora/Adv2-0] | Adv2-0 Sancti/12-08 G C Maria [Tempora/Adv2-0] white',
      '2030-12-08 | Adv2-0 Sancti/12-08 I. classis white [Tempora/Adv2-0] | Adv2-0 Sancti/12-08 G C Maria [Tempora/Adv2-0] white',
      '2041-12-08 | Adv2-0 Sancti/12-08 I. classis white [Tempora/Adv2-0] | Adv2-0 Sancti/12-08 G C Maria [Tempora/Adv2-0] white',
      '2047-12-08 | Adv2-0 Sancti/12-08 I. classis white [Tempora/Adv2-0] | Adv2-0 Sancti/12-08 G C Maria [Tempora/Adv2-0] white',
    ],
  },
  '2 novembre un dimanche : dimanche gardé, Défunts le 3 (messes 1 à 3), 11-02oct sans effet': {
    divinumOfficium: [
      '2025-11-02 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate [] green',
      '2025-11-03 | Pent21-1 Sancti/11-03sec I. classis black [] | Pent21-1 Sancti/11-03secm1 - - Defunctorum [] black | Pent21-1 Sancti/11-03secm2 - - Defunctorum [] black | Pent21-1 Sancti/11-03secm3 - - Defunctorum [] black',
      '2031-11-02 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate [] green',
      '2031-11-03 | Pent22-1 Sancti/11-03sec I. classis black [] | Pent22-1 Sancti/11-03secm1 - - Defunctorum [] black | Pent22-1 Sancti/11-03secm2 - - Defunctorum [] black | Pent22-1 Sancti/11-03secm3 - - Defunctorum [] black',
      '2036-11-02 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate [] green',
      '2036-11-03 | Pent22-1 Sancti/11-03sec I. classis black [] | Pent22-1 Sancti/11-03secm1 - - Defunctorum [] black | Pent22-1 Sancti/11-03secm2 - - Defunctorum [] black | Pent22-1 Sancti/11-03secm3 - - Defunctorum [] black',
      '2042-11-02 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate [] green',
      '2042-11-03 | Pent23-1 Sancti/11-03sec I. classis black [] | Pent23-1 Sancti/11-03secm1 - - Defunctorum [] black | Pent23-1 Sancti/11-03secm2 - - Defunctorum [] black | Pent23-1 Sancti/11-03secm3 - - Defunctorum [] black',
    ],
    decisions: {
      allSoulsOnSunday: ['2025-11-02', '2031-11-02', '2036-11-02', '2042-11-02'],
      massNumbersShown: ['2025-11-03', '2031-11-03', '2036-11-03', '2042-11-03'],
    },
  },
  'Dimanches après l’Épiphanie reportés : Toussaint 2043': {
    divinumOfficium: [
      '2043-11-01 | Epi4-0 Sancti/11-01 I. classis white [Tempora/Epi4-0] | PentEpi4-0 Sancti/11-01 G C Trinitate [Tempora/Epi4-0] white',
    ],
  },
  'Avent : 1er dimanche du 27 novembre au 3 décembre, 24 décembre un dimanche (T4), féries du 17 au 23': {
    divinumOfficium: [
      '2022-11-27 | Adv1-0 Tempora/Adv1-0 I. classis violet [] | Adv1-0 Tempora/Adv1-0 - C Adv [] violet',
      '2023-12-03 | Adv1-0 Tempora/Adv1-0 I. classis violet [] | Adv1-0 Tempora/Adv1-0 - C Adv [] violet',
      '2023-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Adv [] violet',
      '2028-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Adv [] violet',
      '2034-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Adv [] violet',
      '2045-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Adv [] violet',
      '2026-12-17 | Adv3-4 Tempora/Adv3-4 II. classis violet [] | Adv3-4 Tempora/Adv3-4 - - Adv [] violet',
      '2026-12-18 | Adv3-5 Tempora/Adv3-5 II. classis violet [] | Adv3-5 Tempora/Adv3-5 - - Adv [] violet',
      '2026-12-19 | Adv3-6 Tempora/Adv3-6 II. classis violet [] | Adv3-6 Tempora/Adv3-6 - - Adv [] violet | Adv3-6 Tempora/Adv3-6 - - Adv [] violet',
      '2026-12-21 | Adv4-1 Sancti/12-21 II. classis red [Tempora/Adv4-1] | Adv4-1 Sancti/12-21 G C Apostolis [Tempora/Adv4-1] red',
      '2026-12-22 | Adv4-2 Tempora/Adv4-2 II. classis violet [] | Adv4-2 Tempora/Adv4-2 - - Adv [] violet',
      '2026-12-23 | Adv4-3 Tempora/Adv4-3 II. classis violet [] | Adv4-3 Tempora/Adv4-3 - - Adv [] violet',
    ],
    written: [
      '2022-11-27 | Adv1-0 Tempora/Adv1-0 I. classis violet [] | Adv1-0 Tempora/Adv1-0 - C Trinitate [] violet',
      '2023-12-03 | Adv1-0 Tempora/Adv1-0 I. classis violet [] | Adv1-0 Tempora/Adv1-0 - C Trinitate [] violet',
      '2023-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Trinitate [] violet',
      '2028-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Trinitate [] violet',
      '2034-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Trinitate [] violet',
      '2045-12-24 | Adv4-0 Sancti/12-24s I. classis violet [] | Adv4-0 Sancti/12-24s - C Trinitate [] violet',
      '2026-12-17 | Adv3-4 Tempora/Adv3-4 II. classis violet [] | Adv3-4 Tempora/Adv3-4 - - Communis [] violet',
      '2026-12-18 | Adv3-5 Tempora/Adv3-5 II. classis violet [] | Adv3-5 Tempora/Adv3-5 - - Communis [] violet',
      '2026-12-19 | Adv3-6 Tempora/Adv3-6 II. classis violet [] | Adv3-6 Tempora/Adv3-6 - - Communis [] violet | Adv3-6 Tempora/Adv3-6 - - Communis [] violet',
      '2026-12-22 | Adv4-2 Tempora/Adv4-2 II. classis violet [] | Adv4-2 Tempora/Adv4-2 - - Communis [] violet',
      '2026-12-23 | Adv4-3 Tempora/Adv4-3 II. classis violet [] | Adv4-3 Tempora/Adv4-3 - - Communis [] violet',
    ],
    decisions: {
      adventPreface: [
        '2022-11-27',
        '2023-12-03',
        '2023-12-24',
        '2028-12-24',
        '2034-12-24',
        '2045-12-24',
        '2026-12-17',
        '2026-12-18',
        '2026-12-19',
        '2026-12-22',
        '2026-12-23',
      ],
      firstClassFeastOnSundayPreface: ['2023-12-24', '2028-12-24', '2034-12-24', '2045-12-24'],
      massNumbersShown: ['2026-12-19'],
    },
  },
  [EMBER_ROW_TITLE]: {
    divinumOfficium: [
      '2020-09-23 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-23] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-23] violet',
      '2021-09-22 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-22] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-22] violet',
      '2022-09-21 | Pent15-3 Sancti/09-21 II. classis red [Tempora/Pent15-3] | Pent15-3 Sancti/09-21 G C Apostolis [Tempora/Pent15-3] red',
      '2023-09-20 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-20] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-20] violet',
      '2024-09-18 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-18] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-18] violet',
      '2024-09-21 | Pent17-6 Sancti/09-21 II. classis red [Tempora/Pent17-6] | Pent17-6 Sancti/09-21 G C Apostolis [Tempora/Pent17-6] red',
      '2025-09-24 | Pent15-3 Tempora/Pent15-3 II. classis violet [Sancti/09-24] | Pent15-3 Tempora/Pent15-3 - - Maria [Sancti/09-24] violet',
      '2026-09-23 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-23] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-23] violet',
      '2027-09-22 | Pent18-3 Tempora/Pent18-3 II. classis violet [Sancti/09-22] | Pent18-3 Tempora/Pent18-3 - - Communis [Sancti/09-22] violet',
      '2028-09-20 | Pent15-3 Tempora/Pent15-3 II. classis violet [Sancti/09-20] | Pent15-3 Tempora/Pent15-3 - - Communis [Sancti/09-20] violet',
      '2029-09-19 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-19] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-19] violet',
      '2029-09-21 | Pent17-5 Sancti/09-21 II. classis red [Tempora/Pent17-5] | Pent17-5 Sancti/09-21 G C Apostolis [Tempora/Pent17-5] red',
      '2030-09-18 | Pent14-3 Tempora/Pent14-3 II. classis violet [Sancti/09-18] | Pent14-3 Tempora/Pent14-3 - - Communis [Sancti/09-18] violet',
      '2030-09-21 | Pent14-6 Sancti/09-21 II. classis red [Tempora/Pent14-6] | Pent14-6 Sancti/09-21 G C Apostolis [Tempora/Pent14-6] red',
      '2031-09-24 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-24] | Pent16-3 Tempora/Pent16-3 - - Maria [Sancti/09-24] violet',
      '2032-09-22 | Pent18-3 Tempora/Pent18-3 II. classis violet [Sancti/09-22] | Pent18-3 Tempora/Pent18-3 - - Communis [Sancti/09-22] violet',
      '2033-09-21 | Pent15-3 Sancti/09-21 II. classis red [Tempora/Pent15-3] | Pent15-3 Sancti/09-21 G C Apostolis [Tempora/Pent15-3] red',
      '2034-09-20 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-20] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-20] violet',
      '2035-09-19 | Pent18-3 Tempora/Pent18-3 II. classis violet [Sancti/09-19] | Pent18-3 Tempora/Pent18-3 - - Communis [Sancti/09-19] violet',
      '2035-09-21 | Pent18-5 Sancti/09-21 II. classis red [Tempora/Pent18-5] | Pent18-5 Sancti/09-21 G C Apostolis [Tempora/Pent18-5] red',
      '2036-09-24 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-24] | Pent16-3 Tempora/Pent16-3 - - Maria [Sancti/09-24] violet',
      '2037-09-23 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-23] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-23] violet',
      '2038-09-22 | Pent14-3 Tempora/Pent14-3 II. classis violet [Sancti/09-22] | Pent14-3 Tempora/Pent14-3 - - Communis [Sancti/09-22] violet',
      '2039-09-21 | Pent16-3 Sancti/09-21 II. classis red [Tempora/Pent16-3] | Pent16-3 Sancti/09-21 G C Apostolis [Tempora/Pent16-3] red',
      '2040-09-19 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-19] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-19] violet',
      '2040-09-21 | Pent17-5 Sancti/09-21 II. classis red [Tempora/Pent17-5] | Pent17-5 Sancti/09-21 G C Apostolis [Tempora/Pent17-5] red',
      '2041-09-18 | Pent14-3 Tempora/Pent14-3 II. classis violet [Sancti/09-18] | Pent14-3 Tempora/Pent14-3 - - Communis [Sancti/09-18] violet',
      '2041-09-21 | Pent14-6 Sancti/09-21 II. classis red [Tempora/Pent14-6] | Pent14-6 Sancti/09-21 G C Apostolis [Tempora/Pent14-6] red',
      '2042-09-24 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-24] | Pent17-3 Tempora/Pent17-3 - - Maria [Sancti/09-24] violet',
      '2043-09-23 | Pent18-3 Tempora/Pent18-3 II. classis violet [Sancti/09-23] | Pent18-3 Tempora/Pent18-3 - - Communis [Sancti/09-23] violet',
      '2044-09-21 | Pent15-3 Sancti/09-21 II. classis red [Tempora/Pent15-3] | Pent15-3 Sancti/09-21 G C Apostolis [Tempora/Pent15-3] red',
      '2045-09-20 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-20] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-20] violet',
      '2046-09-19 | Pent18-3 Tempora/Pent18-3 II. classis violet [Sancti/09-19] | Pent18-3 Tempora/Pent18-3 - - Communis [Sancti/09-19] violet',
      '2046-09-21 | Pent18-5 Sancti/09-21 II. classis red [Tempora/Pent18-5] | Pent18-5 Sancti/09-21 G C Apostolis [Tempora/Pent18-5] red',
      '2047-09-18 | Pent15-3 Tempora/Pent15-3 II. classis violet [Sancti/09-18] | Pent15-3 Tempora/Pent15-3 - - Communis [Sancti/09-18] violet',
      '2047-09-21 | Pent15-6 Sancti/09-21 II. classis red [Tempora/Pent15-6] | Pent15-6 Sancti/09-21 G C Apostolis [Tempora/Pent15-6] red',
      '2048-09-23 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-23] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-23] violet',
      '2049-09-22 | Pent15-3 Tempora/Pent15-3 II. classis violet [Sancti/09-22] | Pent15-3 Tempora/Pent15-3 - - Communis [Sancti/09-22] violet',
      '2050-09-21 | Pent16-3 Sancti/09-21 II. classis red [Tempora/Pent16-3] | Pent16-3 Sancti/09-21 G C Apostolis [Tempora/Pent16-3] red',
    ],
    written: [
      '2025-09-24 | Pent15-3 Tempora/Pent15-3 II. classis violet [Sancti/09-24] | Pent15-3 Tempora/Pent15-3 - - Communis [Sancti/09-24] violet',
      '2031-09-24 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-24] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-24] violet',
      '2036-09-24 | Pent16-3 Tempora/Pent16-3 II. classis violet [Sancti/09-24] | Pent16-3 Tempora/Pent16-3 - - Communis [Sancti/09-24] violet',
      '2042-09-24 | Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-24] | Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-24] violet',
    ],
    decisions: {
      prefaceFromCommemoration: ['2025-09-24', '2031-09-24', '2036-09-24', '2042-09-24'],
      septemberEmberDays: 'every-day',
    },
  },
  'Christ-Roi (T2)': {
    divinumOfficium: [
      '2026-10-25 | Pent22-0 Sancti/10-DUr I. classis white [] | Pent22-0 Sancti/10-DUr G C Regis [] white',
      '2027-10-31 | Epi4-0 Sancti/10-DUr I. classis white [] | PentEpi4-0 Sancti/10-DUr G C Regis [] white',
    ],
  },
  'Triduum : « Full text », couleurs': {
    divinumOfficium: [
      '2026-04-02 | Quad6-4 Tempora/Quad6-4r I. classis white [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
      '2026-04-03 | Quad6-5 Tempora/Quad6-5r I. classis black [] | Quad6-5 Tempora/Quad6-5r . . - full-text [] black',
      '2026-04-04 | Quad6-6 Tempora/Quad6-6r I. classis violet [] | Quad6-6 Tempora/Quad6-6r . . - full-text [] violet',
    ],
    written: [
      '2026-04-02 | Quad6-4 Tempora/Quad6-4r I. classis violet [] | Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white | Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
      '2026-04-03 | Quad6-5 Tempora/Quad6-5r I. classis violet [] | Quad6-5 Tempora/Quad6-5r . . - full-text [] black',
    ],
    decisions: {
      triduumOfficeColor: ['2026-04-02', '2026-04-03'],
      massNumbersShown: ['2026-04-02'],
      dayColorSource: ['2026-04-03', '2026-04-04'],
      easterVigilMassColor: ['2026-04-04'],
    },
  },
  'Saint Nom un dimanche 5 janvier (T1)': {
    divinumOfficium: [
      '2020-01-05 | Nat5 Tempora/Nat2-0 II. classis white [] | Nat5 Tempora/Nat2-0 G C Nat [] white',
      '2025-01-05 | Nat5 Tempora/Nat2-0 II. classis white [] | Nat5 Tempora/Nat2-0 G C Nat [] white',
      '2031-01-05 | Nat5 Tempora/Nat2-0 II. classis white [] | Nat5 Tempora/Nat2-0 G C Nat [] white',
      '2042-01-05 | Nat5 Tempora/Nat2-0 II. classis white [] | Nat5 Tempora/Nat2-0 G C Nat [] white',
      '2048-01-05 | Nat5 Tempora/Nat2-0 II. classis white [] | Nat5 Tempora/Nat2-0 G C Nat [] white',
    ],
    decisions: { holyNamePlacement: 'every-day', holyNameSundayJanuary5Commemoration: 'every-day' },
  },
  '13 janvier un dimanche, samedi 12': {
    divinumOfficium: [
      '2030-01-12 | Nat12 Sancti/01-12 IV. classis white [] | Nat12 Sancti/01-12 G - Epi [] white',
      '2030-01-13 | Epi1-0 Tempora/Epi1-0 II. classis white [] | Epi1-0 Tempora/Epi1-0 G C Epi [] white',
      '2036-01-12 | Nat12 Sancti/01-12 IV. classis white [] | Nat12 Sancti/01-12 G - Epi [] white',
      '2036-01-13 | Epi1-0 Tempora/Epi1-0 II. classis white [] | Epi1-0 Tempora/Epi1-0 G C Epi [] white',
      '2041-01-12 | Nat12 Sancti/01-12 IV. classis white [] | Nat12 Sancti/01-12 G - Epi [] white',
      '2041-01-13 | Epi1-0 Tempora/Epi1-0 II. classis white [] | Epi1-0 Tempora/Epi1-0 G C Epi [] white',
      '2047-01-12 | Nat12 Sancti/01-12 IV. classis white [] | Nat12 Sancti/01-12 G - Epi [] white',
      '2047-01-13 | Epi1-0 Tempora/Epi1-0 II. classis white [] | Epi1-0 Tempora/Epi1-0 G C Epi [] white',
    ],
    written: [
      '2030-01-12 | Nat12 Commune/C10b IV. classis white [] | Nat12 Commune/C10b G - Maria [] white',
      '2036-01-12 | Nat12 Commune/C10b IV. classis white [] | Nat12 Commune/C10b G - Maria [] white',
      '2041-01-12 | Nat12 Commune/C10b IV. classis white [] | Nat12 Commune/C10b G - Maria [] white',
      '2047-01-12 | Nat12 Commune/C10b IV. classis white [] | Nat12 Commune/C10b G - Maria [] white',
    ],
    decisions: { saturdayJanuary12Office: ['2030-01-12', '2036-01-12', '2041-01-12', '2047-01-12'] },
  },
  'Dimanche du 29 au 31 décembre': {
    divinumOfficium: [
      '2023-12-31 | Nat31 Tempora/Nat1-0 II. classis white [] | Nat31 Tempora/Nat1-0 G C Nat [] white',
      '2024-12-29 | Nat29 Tempora/Nat1-0a II. classis white [] | Nat29 Tempora/Nat1-0a G C Nat [] white',
      '2028-12-31 | Nat31 Tempora/Nat1-0 II. classis white [] | Nat31 Tempora/Nat1-0 G C Nat [] white',
      '2029-12-30 | Nat30 Tempora/Nat1-0 II. classis white [] | Nat30 Tempora/Nat1-0 G C Nat [] white',
      '2030-12-29 | Nat29 Tempora/Nat1-0a II. classis white [] | Nat29 Tempora/Nat1-0a G C Nat [] white',
      '2034-12-31 | Nat31 Tempora/Nat1-0 II. classis white [] | Nat31 Tempora/Nat1-0 G C Nat [] white',
      '2035-12-30 | Nat30 Tempora/Nat1-0 II. classis white [] | Nat30 Tempora/Nat1-0 G C Nat [] white',
      '2040-12-30 | Nat30 Tempora/Nat1-0 II. classis white [] | Nat30 Tempora/Nat1-0 G C Nat [] white',
      '2041-12-29 | Nat29 Tempora/Nat1-0a II. classis white [] | Nat29 Tempora/Nat1-0a G C Nat [] white',
      '2045-12-31 | Nat31 Tempora/Nat1-0 II. classis white [] | Nat31 Tempora/Nat1-0 G C Nat [] white',
      '2046-12-30 | Nat30 Tempora/Nat1-0 II. classis white [] | Nat30 Tempora/Nat1-0 G C Nat [] white',
      '2047-12-29 | Nat29 Tempora/Nat1-0a II. classis white [] | Nat29 Tempora/Nat1-0a G C Nat [] white',
    ],
    decisions: { christmasOctaveSundayCommemoration: 'every-day' },
  },
  'S. Étienne et Saints Innocents : Credo (CR n. 475d) ; un dimanche, le dimanche dans l’octave': {
    divinumOfficium: [
      '2020-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2020-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2021-12-26 | Nat26 Tempora/Nat1-0 II. classis white [Sancti/12-26] | Nat26 Tempora/Nat1-0 G C Nat [Sancti/12-26] white',
      '2021-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2022-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2022-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2023-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2023-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2024-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2024-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2025-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2025-12-28 | Nat28 Tempora/Nat1-0 II. classis white [Sancti/12-28r] | Nat28 Tempora/Nat1-0 G C Nat [Sancti/12-28r] white',
      '2026-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2026-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2027-12-26 | Nat26 Tempora/Nat1-0 II. classis white [Sancti/12-26] | Nat26 Tempora/Nat1-0 G C Nat [Sancti/12-26] white',
      '2027-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2028-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2028-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2029-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2029-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2030-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2030-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2031-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2031-12-28 | Nat28 Tempora/Nat1-0 II. classis white [Sancti/12-28r] | Nat28 Tempora/Nat1-0 G C Nat [Sancti/12-28r] white',
      '2032-12-26 | Nat26 Tempora/Nat1-0 II. classis white [Sancti/12-26] | Nat26 Tempora/Nat1-0 G C Nat [Sancti/12-26] white',
      '2032-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2033-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2033-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2034-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2034-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2035-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2035-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2036-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2036-12-28 | Nat28 Tempora/Nat1-0 II. classis white [Sancti/12-28r] | Nat28 Tempora/Nat1-0 G C Nat [Sancti/12-28r] white',
      '2037-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2037-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2038-12-26 | Nat26 Tempora/Nat1-0 II. classis white [Sancti/12-26] | Nat26 Tempora/Nat1-0 G C Nat [Sancti/12-26] white',
      '2038-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2039-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2039-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2040-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2040-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2041-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2041-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2042-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2042-12-28 | Nat28 Tempora/Nat1-0 II. classis white [Sancti/12-28r] | Nat28 Tempora/Nat1-0 G C Nat [Sancti/12-28r] white',
      '2043-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2043-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2044-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2044-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2045-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2045-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2046-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2046-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2047-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2047-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2048-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2048-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2049-12-26 | Nat26 Tempora/Nat1-0 II. classis white [Sancti/12-26] | Nat26 Tempora/Nat1-0 G C Nat [Sancti/12-26] white',
      '2049-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
      '2050-12-26 | Nat26 Sancti/12-26 II. classis red [Tempora/Nat26] | Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red',
      '2050-12-28 | Nat28 Sancti/12-28r II. classis red [Tempora/Nat28] | Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red',
    ],
    decisions: { credoSecondClassFeasts: 'except-sundays' },
  },
  'Missions : messe du dimanche, oraison de la Propagation (avant-dernier dimanche d’octobre)': {
    divinumOfficium: [
      '2020-10-18 | Pent20-0 Tempora/Pent20-0 II. classis green [Sancti/10-18] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [Sancti/10-18] green',
      '2021-10-24 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2022-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2023-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2024-10-20 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2025-10-19 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2026-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [Sancti/10-18] green',
      '2027-10-24 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2028-10-22 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2029-10-21 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2030-10-20 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2031-10-19 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2032-10-24 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2033-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2034-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2035-10-21 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2036-10-19 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2037-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [Sancti/10-18] green',
      '2038-10-24 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2039-10-23 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2040-10-21 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2041-10-20 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2042-10-19 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2043-10-18 | Pent22-0 Tempora/Pent22-0 II. classis green [Sancti/10-18] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:commemoration [Sancti/10-18] green',
      '2044-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2045-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2046-10-21 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2047-10-20 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2048-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [Sancti/10-18] green',
      '2049-10-24 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
      '2050-10-23 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:commemoration [pro-fidei-propagatione] green',
    ],
    written: [
      '2020-10-18 | Pent20-0 Tempora/Pent20-0 II. classis green [Sancti/10-18] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [Sancti/10-18] green',
      '2021-10-24 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:sub-unica [] green',
      '2022-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2023-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
      '2024-10-20 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:sub-unica [] green',
      '2025-10-19 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:sub-unica [] green',
      '2026-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [Sancti/10-18] green',
      '2027-10-24 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:sub-unica [] green',
      '2028-10-22 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2029-10-21 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:sub-unica [] green',
      '2030-10-20 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:sub-unica [] green',
      '2031-10-19 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2032-10-24 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:sub-unica [] green',
      '2033-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2034-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
      '2035-10-21 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:sub-unica [] green',
      '2036-10-19 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2037-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [Sancti/10-18] green',
      '2038-10-24 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:sub-unica [] green',
      '2039-10-23 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
      '2040-10-21 | Pent22-0 Tempora/Pent22-0 II. classis green [] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:sub-unica [] green',
      '2041-10-20 | Pent19-0 Tempora/Pent19-0 II. classis green [] | Pent19-0 Tempora/Pent19-0 G C Trinitate prop:sub-unica [] green',
      '2042-10-19 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
      '2043-10-18 | Pent22-0 Tempora/Pent22-0 II. classis green [Sancti/10-18] | Pent22-0 Tempora/Pent22-0 G C Trinitate prop:sub-unica [Sancti/10-18] green',
      '2044-10-23 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2045-10-22 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
      '2046-10-21 | Pent23-0 Tempora/Pent23-0 II. classis green [] | Pent23-0 Tempora/Pent23-0 G C Trinitate prop:sub-unica [] green',
      '2047-10-20 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2048-10-18 | Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [Sancti/10-18] green',
      '2049-10-24 | Pent20-0 Tempora/Pent20-0 II. classis green [] | Pent20-0 Tempora/Pent20-0 G C Trinitate prop:sub-unica [] green',
      '2050-10-23 | Pent21-0 Tempora/Pent21-0 II. classis green [] | Pent21-0 Tempora/Pent21-0 G C Trinitate prop:sub-unica [] green',
    ],
    decisions: { missionSundayCollect: 'every-day' },
  },
  'Rogations et S. Marc : jours où les options divergent': {
    divinumOfficium: [
      '2021-04-25 | Pasc3-0 Tempora/Pasc3-0r II. classis white [Sancti/04-25] | Pasc3-0 Tempora/Pasc3-0r G C Apostolis [Sancti/04-25] white',
      '2025-04-25 | Pasc0-5 Tempora/Pasc0-5 Dies Octavæ I. classis white [] | Pasc0-5 Tempora/Pasc0-5 G C Pasch [] white',
      '2027-04-25 | Pasc4-0 Tempora/Pasc4-0 II. classis white [Sancti/04-25] | Pasc4-0 Tempora/Pasc4-0 G C Apostolis [Sancti/04-25] white',
      '2030-04-25 | Pasc0-4 Tempora/Pasc0-4 Dies Octavæ I. classis white [] | Pasc0-4 Tempora/Pasc0-4 G C Pasch [] white',
      '2032-04-25 | Pasc4-0 Tempora/Pasc4-0 II. classis white [Sancti/04-25] | Pasc4-0 Tempora/Pasc4-0 G C Apostolis [Sancti/04-25] white',
      '2038-04-27 | Pasc0-2 Tempora/Pasc0-2 Dies Octavæ I. classis white [] | Pasc0-2 Tempora/Pasc0-2 G C Pasch [] white',
      '2041-04-25 | Pasc0-4 Tempora/Pasc0-4 Dies Octavæ I. classis white [] | Pasc0-4 Tempora/Pasc0-4 G C Pasch [] white',
      '2049-04-25 | Pasc1-0 Tempora/Pasc1-0 I. classis white [] | Pasc1-0 Tempora/Pasc1-0 G C Pasch [] white',
    ],
    written: [
      '2021-04-25 | Pasc3-0 Tempora/Pasc3-0r II. classis white [Sancti/04-25] | Pasc3-0 Tempora/Pasc3-0r G C Pasch [litaniae-majores] white',
      '2025-04-25 | Pasc0-5 Tempora/Pasc0-5 Dies Octavæ I. classis white [] | Pasc0-5 Tempora/Pasc0-5 G C Pasch [litaniae-majores] white',
      '2027-04-25 | Pasc4-0 Tempora/Pasc4-0 II. classis white [Sancti/04-25] | Pasc4-0 Tempora/Pasc4-0 G C Pasch [litaniae-majores] white',
      '2030-04-25 | Pasc0-4 Tempora/Pasc0-4 Dies Octavæ I. classis white [] | Pasc0-4 Tempora/Pasc0-4 G C Pasch [litaniae-majores] white',
      '2032-04-25 | Pasc4-0 Tempora/Pasc4-0 II. classis white [Sancti/04-25] | Pasc4-0 Tempora/Pasc4-0 G C Pasch [litaniae-majores] white',
      '2038-04-27 | Pasc0-2 Tempora/Pasc0-2 Dies Octavæ I. classis white [] | Pasc0-2 Tempora/Pasc0-2 G C Pasch [litaniae-majores] white',
      '2041-04-25 | Pasc0-4 Tempora/Pasc0-4 Dies Octavæ I. classis white [] | Pasc0-4 Tempora/Pasc0-4 G C Pasch [litaniae-majores] white',
      '2049-04-25 | Pasc1-0 Tempora/Pasc1-0 I. classis white [] | Pasc1-0 Tempora/Pasc1-0 G C Pasch [litaniae-majores] white',
    ],
    decisions: {
      rogationsGreaterLitanies: 'every-day',
      prefaceFromCommemoration: ['2021-04-25', '2027-04-25', '2032-04-25'],
    },
  },
  '18 mai : oraison du couronnement (Ascension le 18 mai : 2023, 2034, 2045)': {
    divinumOfficium: [
      '2020-05-18 | Pasc5-1 Sancti/05-18 III. classis red [] | Pasc5-1 Sancti/05-18 G - Pasch coronatio [] red',
      '2021-05-18 | Pasc6-2 Sancti/05-18 III. classis red [] | Pasc6-2 Sancti/05-18 G - Asc coronatio [] red',
      '2022-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch coronatio [] red',
      '2023-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc coronatio [] white',
      '2023-05-19 | Pasc5-5 Sancti/05-19 III. classis white [Sancti/05-19o] | Pasc5-5 Sancti/05-19 G - Asc [Sancti/05-19o] white',
      '2024-05-18 | Pasc6-6 Tempora/Pasc6-6r I. classis red [] | Pasc6-6 Tempora/Pasc6-6r G - Spiritu coronatio [] red',
      '2025-05-18 | Pasc4-0 Tempora/Pasc4-0 II. classis white [] | Pasc4-0 Tempora/Pasc4-0 G C Pasch coronatio [] white',
      '2026-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc coronatio [] red',
      '2027-05-18 | Pasc7-2 Tempora/Pasc7-2 Dies Octavæ I. classis red [] | Pasc7-2 Tempora/Pasc7-2 G C Spiritu coronatio [] red',
      '2028-05-18 | Pasc4-4 Sancti/05-18 III. classis red [] | Pasc4-4 Sancti/05-18 G - Pasch coronatio [] red',
      '2029-05-18 | Pasc6-5 Sancti/05-18 III. classis red [] | Pasc6-5 Sancti/05-18 G - Asc coronatio [] red',
      '2030-05-18 | Pasc3-6 Sancti/05-18 III. classis red [] | Pasc3-6 Sancti/05-18 G - Pasch coronatio [] red',
      '2031-05-18 | Pasc5-0 Tempora/Pasc5-0 II. classis white [] | Pasc5-0 Tempora/Pasc5-0 G C Pasch coronatio [] white',
      '2032-05-18 | Pasc7-2 Tempora/Pasc7-2 Dies Octavæ I. classis red [] | Pasc7-2 Tempora/Pasc7-2 G C Spiritu coronatio [] red',
      '2033-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch coronatio [] red',
      '2034-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc coronatio [] white',
      '2034-05-19 | Pasc5-5 Sancti/05-19 III. classis white [Sancti/05-19o] | Pasc5-5 Sancti/05-19 G - Asc [Sancti/05-19o] white',
      '2035-05-18 | Pasc7-5 Tempora/Pasc7-5 Dies Octavæ I. classis red [] | Pasc7-5 Tempora/Pasc7-5 G C Spiritu coronatio [] red',
      '2036-05-18 | Pasc5-0 Tempora/Pasc5-0 II. classis white [] | Pasc5-0 Tempora/Pasc5-0 G C Pasch coronatio [] white',
      '2037-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc coronatio [] red',
      '2038-05-18 | Pasc3-2 Sancti/05-18 III. classis red [] | Pasc3-2 Sancti/05-18 G - Pasch coronatio [] red',
      '2039-05-18 | Pasc5-3 Tempora/Pasc5-3 II. classis white [Sancti/05-18] | Pasc5-3 Tempora/Pasc5-3 G - Pasch coronatio [Sancti/05-18] white',
      '2040-05-18 | Pasc6-5 Sancti/05-18 III. classis red [] | Pasc6-5 Sancti/05-18 G - Asc coronatio [] red',
      '2041-05-18 | Pasc3-6 Sancti/05-18 III. classis red [] | Pasc3-6 Sancti/05-18 G - Pasch coronatio [] red',
      '2042-05-18 | Pasc6-0 Tempora/Pasc6-0 II. classis white [] | Pasc6-0 Tempora/Pasc6-0 G C Asc coronatio [] white',
      '2043-05-18 | Pasc7-1 Tempora/Pasc7-1 Dies Octavæ I. classis red [] | Pasc7-1 Tempora/Pasc7-1 G C Spiritu coronatio [] red',
      '2044-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch coronatio [] red',
      '2045-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc coronatio [] white',
      '2045-05-19 | Pasc5-5 Sancti/05-19 III. classis white [Sancti/05-19o] | Pasc5-5 Sancti/05-19 G - Asc [Sancti/05-19o] white',
      '2046-05-18 | Pasc7-5 Tempora/Pasc7-5 Dies Octavæ I. classis red [] | Pasc7-5 Tempora/Pasc7-5 G C Spiritu coronatio [] red',
      '2047-05-18 | Pasc4-6 Sancti/05-18 III. classis red [] | Pasc4-6 Sancti/05-18 G - Pasch coronatio [] red',
      '2048-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc coronatio [] red',
      '2049-05-18 | Pasc4-2 Sancti/05-18 III. classis red [] | Pasc4-2 Sancti/05-18 G - Pasch coronatio [] red',
      '2050-05-18 | Pasc5-3 Tempora/Pasc5-3 II. classis white [Sancti/05-18] | Pasc5-3 Tempora/Pasc5-3 G - Pasch coronatio [Sancti/05-18] white',
    ],
    written: [
      '2020-05-18 | Pasc5-1 Sancti/05-18 III. classis red [] | Pasc5-1 Sancti/05-18 G - Pasch [] red',
      '2021-05-18 | Pasc6-2 Sancti/05-18 III. classis red [] | Pasc6-2 Sancti/05-18 G - Asc [] red',
      '2022-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch [] red',
      '2023-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc [] white',
      '2024-05-18 | Pasc6-6 Tempora/Pasc6-6r I. classis white [] | Pasc6-6 Tempora/Pasc6-6r G - Spiritu [] red',
      '2025-05-18 | Pasc4-0 Tempora/Pasc4-0 II. classis white [] | Pasc4-0 Tempora/Pasc4-0 G C Pasch [] white',
      '2026-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc [] red',
      '2027-05-18 | Pasc7-2 Tempora/Pasc7-2 Dies Octavæ I. classis red [] | Pasc7-2 Tempora/Pasc7-2 G C Spiritu [] red',
      '2028-05-18 | Pasc4-4 Sancti/05-18 III. classis red [] | Pasc4-4 Sancti/05-18 G - Pasch [] red',
      '2029-05-18 | Pasc6-5 Sancti/05-18 III. classis red [] | Pasc6-5 Sancti/05-18 G - Asc [] red',
      '2030-05-18 | Pasc3-6 Sancti/05-18 III. classis red [] | Pasc3-6 Sancti/05-18 G - Pasch [] red',
      '2031-05-18 | Pasc5-0 Tempora/Pasc5-0 II. classis white [] | Pasc5-0 Tempora/Pasc5-0 G C Pasch [] white',
      '2032-05-18 | Pasc7-2 Tempora/Pasc7-2 Dies Octavæ I. classis red [] | Pasc7-2 Tempora/Pasc7-2 G C Spiritu [] red',
      '2033-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch [] red',
      '2034-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc [] white',
      '2035-05-18 | Pasc7-5 Tempora/Pasc7-5 Dies Octavæ I. classis red [] | Pasc7-5 Tempora/Pasc7-5 G C Spiritu [] red',
      '2036-05-18 | Pasc5-0 Tempora/Pasc5-0 II. classis white [] | Pasc5-0 Tempora/Pasc5-0 G C Pasch [] white',
      '2037-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc [] red',
      '2038-05-18 | Pasc3-2 Sancti/05-18 III. classis red [] | Pasc3-2 Sancti/05-18 G - Pasch [] red',
      '2039-05-18 | Pasc5-3 Tempora/Pasc5-3 II. classis white [Sancti/05-18] | Pasc5-3 Tempora/Pasc5-3 G - Pasch [Sancti/05-18] white',
      '2040-05-18 | Pasc6-5 Sancti/05-18 III. classis red [] | Pasc6-5 Sancti/05-18 G - Asc [] red',
      '2041-05-18 | Pasc3-6 Sancti/05-18 III. classis red [] | Pasc3-6 Sancti/05-18 G - Pasch [] red',
      '2042-05-18 | Pasc6-0 Tempora/Pasc6-0 II. classis white [] | Pasc6-0 Tempora/Pasc6-0 G C Asc [] white',
      '2043-05-18 | Pasc7-1 Tempora/Pasc7-1 Dies Octavæ I. classis red [] | Pasc7-1 Tempora/Pasc7-1 G C Spiritu [] red',
      '2044-05-18 | Pasc4-3 Sancti/05-18 III. classis red [] | Pasc4-3 Sancti/05-18 G - Pasch [] red',
      '2045-05-18 | Pasc5-4 Tempora/Pasc5-4 I. classis white [] | Pasc5-4 Tempora/Pasc5-4 G C Asc [] white',
      '2046-05-18 | Pasc7-5 Tempora/Pasc7-5 Dies Octavæ I. classis red [] | Pasc7-5 Tempora/Pasc7-5 G C Spiritu [] red',
      '2047-05-18 | Pasc4-6 Sancti/05-18 III. classis red [] | Pasc4-6 Sancti/05-18 G - Pasch [] red',
      '2048-05-18 | Pasc6-1 Sancti/05-18 III. classis red [] | Pasc6-1 Sancti/05-18 G - Asc [] red',
      '2049-05-18 | Pasc4-2 Sancti/05-18 III. classis red [] | Pasc4-2 Sancti/05-18 G - Pasch [] red',
      '2050-05-18 | Pasc5-3 Tempora/Pasc5-3 II. classis white [Sancti/05-18] | Pasc5-3 Tempora/Pasc5-3 G - Pasch [Sancti/05-18] white',
    ],
    decisions: {
      papalCoronationAnniversary: 'every-day',
      pentecostVigilOfficeColor: ['2024-05-18'],
      pentecostVigilHancIgitur: ['2024-05-18'],
    },
  },
  '1er mai un dimanche : fête gardée, pas de transfert': {
    divinumOfficium: [
      '2022-05-01 | Pasc2-0 Sancti/05-01r I. classis white [Tempora/Pasc2-0] | Pasc2-0 Sancti/05-01r G C Joseph [Tempora/Pasc2-0] white',
      '2033-05-01 | Pasc2-0 Sancti/05-01r I. classis white [Tempora/Pasc2-0] | Pasc2-0 Sancti/05-01r G C Joseph [Tempora/Pasc2-0] white',
      '2039-05-01 | Pasc3-0 Sancti/05-01r I. classis white [Tempora/Pasc3-0r] | Pasc3-0 Sancti/05-01r G C Joseph [Tempora/Pasc3-0r] white',
      '2044-05-01 | Pasc2-0 Sancti/05-01r I. classis white [Tempora/Pasc2-0] | Pasc2-0 Sancti/05-01r G C Joseph [Tempora/Pasc2-0] white',
      '2050-05-01 | Pasc3-0 Sancti/05-01r I. classis white [Tempora/Pasc3-0r] | Pasc3-0 Sancti/05-01r G C Joseph [Tempora/Pasc3-0r] white',
    ],
  },
  '16 juillet un samedi (T8)': {
    divinumOfficium: [
      '2022-07-16 | Pent05-6 Sancti/07-16sab IV. classis white [] | Pent05-6 Sancti/07-16sab G - Maria [] white',
      '2033-07-16 | Pent05-6 Sancti/07-16sab IV. classis white [] | Pent05-6 Sancti/07-16sab G - Maria [] white',
      '2039-07-16 | Pent06-6 Sancti/07-16sab IV. classis white [] | Pent06-6 Sancti/07-16sab G - Maria [] white',
      '2044-07-16 | Pent05-6 Sancti/07-16sab IV. classis white [] | Pent05-6 Sancti/07-16sab G - Maria [] white',
      '2050-07-16 | Pent06-6 Sancti/07-16sab IV. classis white [] | Pent06-6 Sancti/07-16sab G - Maria [] white',
    ],
  },
  'Nativité de S. Jean-Baptiste empêchée (T14)': {
    divinumOfficium: [
      '2022-06-24 | Pent02-5 Tempora/Pent02-5 I. classis white [] | Pent02-5 Tempora/Pent02-5 G C Cord [] white',
      '2022-06-25 | Pent02-6 Sancti/06-24 I. classis white [] | Pent02-6 Sancti/06-24 G C Baptista [] white',
      '2033-06-24 | Pent02-5 Tempora/Pent02-5 I. classis white [] | Pent02-5 Tempora/Pent02-5 G C Cord [] white',
      '2033-06-25 | Pent02-6 Sancti/06-24 I. classis white [] | Pent02-6 Sancti/06-24 G C Baptista [] white',
      '2038-06-24 | Pent01-4 Tempora/Pent01-4 I. classis white [] | Pent01-4 Tempora/Pent01-4 G C Sacramento [] white',
      '2038-06-25 | Pent01-5 Sancti/06-24 I. classis white [] | Pent01-5 Sancti/06-24 G C Baptista [] white',
      '2044-06-24 | Pent02-5 Tempora/Pent02-5 I. classis white [] | Pent02-5 Tempora/Pent02-5 G C Cord [] white',
      '2044-06-25 | Pent02-6 Sancti/06-24 I. classis white [] | Pent02-6 Sancti/06-24 G C Baptista [] white',
    ],
  },
  '2 février un dimanche de Septuagésime (T10)': {
    divinumOfficium: [
      '2042-02-02 | Quadp1-0 Sancti/02-02-quadp II. classis white [] | Quadp1-0 Sancti/02-02-quadp G C Nat [] white',
      '2048-02-02 | Quadp1-0 Sancti/02-02-quadp II. classis white [] | Quadp1-0 Sancti/02-02-quadp G C Nat [] white',
    ],
  },
  '6 août et 9 novembre un dimanche (T7)': {
    divinumOfficium: [
      '2023-08-06 | Pent10-0 Sancti/08-06 II. classis white [] | Pent10-0 Sancti/08-06 G C Communis [] white',
      '2028-08-06 | Pent09-0 Sancti/08-06 II. classis white [] | Pent09-0 Sancti/08-06 G C Communis [] white',
      '2034-08-06 | Pent10-0 Sancti/08-06 II. classis white [] | Pent10-0 Sancti/08-06 G C Communis [] white',
      '2045-08-06 | Pent10-0 Sancti/08-06 II. classis white [] | Pent10-0 Sancti/08-06 G C Communis [] white',
      '2025-11-09 | Pent22-0 Sancti/11-09 II. classis white [] | Pent22-0 Sancti/11-09 G C Dedicatio [] white',
      '2031-11-09 | Pent23-0 Sancti/11-09 II. classis white [] | Pent23-0 Sancti/11-09 G C Dedicatio [] white',
      '2036-11-09 | Pent23-0 Sancti/11-09 II. classis white [] | Pent23-0 Sancti/11-09 G C Dedicatio [] white',
      '2042-11-09 | Epi5-0 Sancti/11-09 II. classis white [] | PentEpi5-0 Sancti/11-09 G C Dedicatio [] white',
    ],
  },
  'Toussaint un dimanche': {
    divinumOfficium: [
      '2026-11-01 | Pent23-0 Sancti/11-01 I. classis white [Tempora/Pent23-0] | Pent23-0 Sancti/11-01 G C Trinitate [Tempora/Pent23-0] white',
    ],
    decisions: { firstClassFeastOnSundayPreface: 'every-day' },
  },
  'Écart de données de DO (rangs de la messe)': {
    divinumOfficium: [
      '2049-03-09 | Quad1-2 Tempora/Quad1-2 III. classis violet [Sancti/03-09] | Quad1-2 Sancti/03-09 G - Quad [Tempora/Quad1-2] white',
    ],
    written: [
      '2049-03-09 | Quad1-2 Tempora/Quad1-2 III. classis violet [Sancti/03-09] | Quad1-2 Tempora/Quad1-2 - - Quad [Sancti/03-09] violet',
    ],
    decisions: { massPrecedenceRanks: 'every-day' },
  },
};

/** Coquille de titre chez DO (`Epiiphaniam`, `Tempora/Epi4-1`) : messe blanche chez DO, verte ici. */
const TITLE_TYPO_DATES = ['2020-02-03', '2025-02-03', '2031-02-03'] as const;
const TITLE_TYPO_DIVINUM_OFFICIUM: DayKeys = {
  office: 'Epi4-1 Tempora/Epi4-1 IV. classis green [Sancti/02-03]',
  masses: ['Epi4-1 Tempora/Epi4-1 - - Communis [Sancti/02-03] white'],
};

describe('cas limites (ADR 0008, section 10.3)', () => {
  for (const [title, row] of Object.entries(EDGE_ROWS)) {
    describe(title, () => {
      const writtenByDate = new Map((row.written ?? []).map((line) => [readLineDate(line), line]));
      const cases = row.divinumOfficium.map((line) => [readLineDate(line), line] as const);

      test.each(cases)('%s', (date, expected) => {
        expect(describeDayLine(date, { policy: 'divinum-officium' })).toBe(expected);
        const written = writtenByDate.get(date) ?? expected;
        expect(describeDayLine(date, { policy: 'written-rubrics' })).toBe(written);
        expect(listConsultedDecisions(date, 'written-rubrics')).toEqual(
          expect.arrayContaining(listExpectedDecisions(row, date)),
        );
        if (listSettledOtherwise(date).length === 0) expect(describeDayLine(date, {})).toBe(written);
      });

      test('jours de written et des décisions : jours de la ligne', () => {
        const dates = new Set(cases.map(([date]) => date));
        const listed = Object.values(row.decisions ?? {}).flatMap((days) =>
          typeof days === 'string' ? [] : days,
        );
        expect([...writtenByDate.keys(), ...listed].filter((date) => !dates.has(date))).toEqual([]);
      });
    });
  }

  test.each(TITLE_TYPO_DATES)(
    'coquille de titre chez DO, %s : messe verte ici (divinum-officium-bug)',
    (date) => {
      const [doMass] = TITLE_TYPO_DIVINUM_OFFICIUM.masses;
      const greenMass = doMass?.replace(/ white$/u, ' green');
      const expected = { office: TITLE_TYPO_DIVINUM_OFFICIUM.office, masses: [greenMass] };
      expect(describeDay(date, { policy: 'divinum-officium' })).toEqual(expected);
      expect(describeDay(date, { policy: 'written-rubrics' })).toEqual(expected);
    },
  );
});

/**
 * Rangs de l'office (ADR 0008, section 10.3 : Triduum au rang 7, féries du 17 au 23 décembre à 4.9) :
 * date, rang du gagnant chez DO (`rank` de l'oracle), rang du temporal, férie de l'Avent relevée
 * (`isAdventFeriaRaised`, `SS` l. 877-879 : 2.1 devient 4.9 ; les Quatre-Temps ont déjà 4.9 dans leur
 * [Rank]). Le 21 décembre 2026, S. Thomas (5) l'emporte sur la férie relevée.
 */
const OFFICE_RANKS: readonly (readonly [string, number, number, boolean])[] = [
  ['2026-04-02', 7, 7, false],
  ['2026-04-03', 7, 7, false],
  ['2026-04-04', 7, 7, false],
  ['2026-12-17', 4.9, 4.9, true],
  ['2026-12-18', 4.9, 4.9, false],
  ['2026-12-19', 4.9, 4.9, false],
  ['2026-12-21', 5, 4.9, true],
  ['2026-12-22', 4.9, 4.9, true],
  ['2026-12-23', 4.9, 4.9, true],
];

describe('rangs : Triduum, féries du 17 au 23 décembre', () => {
  test.each(OFFICE_RANKS)('%s : gagnant %s, temporal %s, relevée %s', (date, winner, temporal, raised) => {
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const day = computeLiturgicalDay(parseCivilDate(date), data, settings);
    expect(day.office.precedence.rank).toBe(winner);
    expect(day.office.candidates.temporal.office?.rank?.rank).toBe(temporal);
    expect(day.office.candidates.temporal.office?.isAdventFeriaRaised).toBe(raised);
  });

  // Chaque férie du 17 au 23 décembre de 2020 à 2050 (186 jours) : temporal à 4.9. Mesuré dans l'oracle
  // le 11 décembre 2026 : chaque jour où le temporal gagne chez DO, son rang y vaut 4.9.
  test('2020-2050 : chaque férie du 17 au 23 décembre au rang 4.9', () => {
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const problems: string[] = [];
    for (let year = 2020; year <= 2050; year++) {
      for (let day = 17; day <= 23; day++) {
        const computed = computeLiturgicalDay(parseCivilDate(`${year}-12-${day}`), data, settings);
        const rank = computed.office.candidates.temporal.office?.rank?.rank;
        if (computed.dayOfWeek !== 0 && rank !== 4.9) problems.push(`${year}-12-${day} : ${String(rank)}`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('Quatre-Temps de septembre : semaine 093', () => {
  const settings = parseEngineSettings({ policy: 'divinum-officium' });
  const wednesdays = (EDGE_ROWS[EMBER_ROW_TITLE]?.divinumOfficium ?? [])
    .map(readLineDate)
    .filter((date) => computeDayOfWeek(parseCivilDate(date)) === 3);

  test('31 mercredis', () => expect(wednesdays).toHaveLength(31));

  test.each(wednesdays)('%s : sections de la semaine 093-3 versées au temporal', (date) => {
    const day = computeLiturgicalDay(parseCivilDate(date), data, settings);
    expect(day.office.candidates.temporal.office?.monthWeek).toBe('093-3');
    expect(day.office.candidates.temporal.office?.monthWeekDecision?.decisionId).toBe('septemberEmberDays');
  });
});

describe('2 novembre un dimanche : 11-02oct sans effet', () => {
  // DO met `11-02oct` au 2 (`Transfer/e.txt` l. 34), fichier que l'occurrence ôte (`hc` l. 376) : ses
  // clés (dimanche gagnant, aucune mémoire) sont dans le tableau. Le moteur écrit l'effet (`X-X`).
  test.each(['2025-11-02', '2031-11-02', '2036-11-02', '2042-11-02'])('%s', (date) => {
    const day = computeLiturgicalDay(parseCivilDate(date), data, parseEngineSettings({}));
    const { sanctoral } = day.office.candidates;
    expect(sanctoral.file).toBe('Sancti/X-X');
    expect(sanctoral.office).toBeNull();
    expect(day.explanation.steps.map((step) => step.ruleId)).toContain('transfer.t9-octave-day-placeholder');
    expect(day.laudesCommemorations).toEqual([]);
  });
});

describe('couronnement : les deux sens (CR n. 449-450)', () => {
  const withImpediments = { overrides: { papalCoronationAnniversary: 'may-18-with-impediments' } };

  test('lecture écrite (a) : omise le 18 mai 2023 (Ascension), renvoyée au 19', () => {
    expect(describeDay('2023-05-18', withImpediments).masses).toEqual([
      'Pasc5-4 Tempora/Pasc5-4 G C Asc [] white',
    ]);
    expect(describeDay('2023-05-19', withImpediments).masses).toEqual([
      'Pasc5-5 Sancti/05-19 G - Asc coronatio [Sancti/05-19o] white',
    ]);
  });

  test('lecture écrite (a) : dite le 18 mai 2026, sans empêchement', () => {
    expect(describeDay('2026-05-18', withImpediments).masses).toEqual([
      'Pasc6-1 Sancti/05-18 G - Asc coronatio [] red',
    ]);
  });
});

/**
 * Dimanches entre la Pentecôte et l'Avent : clés du temporal de l'office et de la messe, sous DO. Les
 * huit années de l'ADR où des dimanches après l'Épiphanie sont reportés, et une Pâques tardive (2038).
 * Clés relevées dans l'oracle le 11 décembre 2026 : égales à `expectedSundayKeys` pour ces neuf années.
 */
const SUNDAYS_AFTER_PENTECOST: Readonly<Record<number, { count: number; resumed: readonly number[] }>> = {
  2035: { count: 28, resumed: [3, 4, 5, 6] },
  2046: { count: 28, resumed: [3, 4, 5, 6] },
  2024: { count: 27, resumed: [4, 5, 6] },
  2027: { count: 27, resumed: [4, 5, 6] },
  2029: { count: 27, resumed: [4, 5, 6] },
  2032: { count: 27, resumed: [4, 5, 6] },
  2040: { count: 27, resumed: [4, 5, 6] },
  2043: { count: 27, resumed: [4, 5, 6] },
  2038: { count: 23, resumed: [] },
};

/** Clés de DO : `Pent01-0` à `Pent23-0` (moins, en Pâques tardive), dimanches reportés, `Pent24-0`. */
function expectedSundayKeys(count: number, resumed: readonly number[], prefix: 'Epi' | 'PentEpi'): string[] {
  const pentecost = Array.from(
    { length: count - resumed.length - 1 },
    (_, index) => `Pent${String(index + 1).padStart(2, '0')}-0`,
  );
  return [...pentecost, ...resumed.map((week) => `${prefix}${week}-0`), 'Pent24-0'];
}

describe('dimanches après la Pentecôte (dimanches après l’Épiphanie reportés)', () => {
  test.each(Object.entries(SUNDAYS_AFTER_PENTECOST))('%s', (yearText, { count, resumed }) => {
    const year = Number(yearText);
    const firstSunday = computeDayOfYear(computeEasterDate(year)) + 56;
    const advent = computeDayOfYear(computeFirstAdventSunday(year));
    const sundays = [];
    for (let dayOfYear = firstSunday; dayOfYear < advent; dayOfYear += 7) {
      sundays.push(convertDayOfYearToDate(year, dayOfYear));
    }
    expect(sundays).toHaveLength(count);
    expect(sundays.map((date) => computeTemporalKey(date, 'horas'))).toEqual(
      expectedSundayKeys(count, resumed, 'Epi'),
    );
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const massKeys = sundays.map((date) => planMass(date, data, settings).temporalKey);
    expect(massKeys).toEqual(expectedSundayKeys(count, resumed, 'PentEpi'));
  });
});
