// Cas limites de l'ADR 0008, section 10.3 (lot P16), sur la base publique. Sous la politique
// `divinum-officium`, les valeurs attendues sont les sorties de Divinum Officium, notées en dur : relevées
// le 11 décembre 2026 dans l'oracle calculé le 10 décembre 2026 (commit de DO 12159e7156102b5c1aad29c612
// beab281ea96ec5, win32-x64, `npm run liturgie:oracle -- --from 2020 --to 2050 --propers`). Couleurs de
// DO ramenées aux couleurs liturgiques comme le fait la comparaison (`tools/reference`, `black` et `blue`
// → blanc, `grey` → noir, `purple` → violet, `deeppink` → rose). Sous la politique `current`, mêmes
// valeurs, sauf celles notées : l'issue du réglage courant de la décision nommée (registre lu tel qu'il
// est). Seule exception : la coquille de DO du 3 février (`divinum-officium-bug`), où Vigilia s'écarte de
// DO sous les deux politiques. Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayOfYear,
  computeEasterDate,
  computeFirstAdventSunday,
  computeLiturgicalDay,
  computeTemporalKey,
  convertDayOfYearToDate,
  formatVestmentColor,
  parseCivilDate,
  parseEngineSettings,
  planMass,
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
 * Laudes] ». Messe : « temporal gagnant G|- C|- préface [full-text] [coronatio] [mémoires] couleur »
 * (G : Gloria ; C : Credo ; « - » : absent).
 */
type DayKeys = { readonly office: string; readonly masses: readonly string[] };

/** Un cas limite : valeurs de DO, et celles du réglage courant quand elles en diffèrent. */
type EdgeCase = {
  readonly date: string;
  readonly divinumOfficium: DayKeys;
  readonly current?: Partial<DayKeys>;
  /** Décisions nommées par l'ADR, consultées ce jour-là. */
  readonly decisions?: readonly string[];
};

/** Office d'un jour, sous la forme de `DayKeys`. */
function describeOffice(date: string, settings: EngineSettingsInput): string {
  const day = computeLiturgicalDay(parseCivilDate(date), data, parseEngineSettings(settings));
  const laudes = day.laudesCommemorations.map((item) => item.id).join(',');
  const parts = [day.temporalKey, day.office.precedence.winnerFile, day.office.liturgicalClass.label];
  return `${parts.join(' ')} ${formatVestmentColor(day.color)} [${laudes}]`;
}

/** Une messe du plan, sous la forme de `DayKeys`. */
function describeMass(plan: MassPlan, mass: PlannedMass): string {
  const parts = [
    plan.temporalKey,
    mass.file,
    mass.gloria ? 'G' : '-',
    mass.credo ? 'C' : '-',
    mass.preface ?? '-',
    ...(mass.isFullText ? ['full-text'] : []),
    ...(mass.coronation === null ? [] : ['coronatio']),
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

/** Décisions consultées un jour, sous les réglages courants (office, plan et chaque messe). */
function listConsultedDecisions(date: string): string[] {
  const settings = parseEngineSettings({});
  const day = computeLiturgicalDay(parseCivilDate(date), data, settings);
  const plan = planMass(parseCivilDate(date), data, settings);
  const applied: AppliedDecision[] = [
    ...day.explanation.decisions,
    ...plan.explanation.decisions,
    ...plan.masses.flatMap((mass) => mass.explanation.decisions),
  ];
  return [...new Set(applied.map((decision) => decision.decisionId))];
}

/** Cas de l'ADR 0008, section 10.3, rangés par ligne du tableau. */
const EDGE_CASES: Readonly<Record<string, readonly EdgeCase[]>> = {
  'Pâques le 25 mars : Annonciation le lundi 2 avril, S. Joseph le mardi 3 (T11, T12)': [
    {
      date: '2035-03-25',
      divinumOfficium: {
        office: 'Pasc0-0 Tempora/Pasc0-0 I. classis white []',
        masses: ['Pasc0-0 Tempora/Pasc0-0 G C Pasch [] white'],
      },
    },
    ...['2035', '2046'].flatMap((year) => [
      {
        date: `${year}-04-02`,
        divinumOfficium: {
          office: 'Pasc1-1 Sancti/03-25 I. classis white []',
          masses: ['Pasc1-1 Sancti/03-25 G C Maria [] white'],
        },
        decisions: ['annunciationAndJosephAfterEaster'],
      },
      {
        date: `${year}-04-03`,
        divinumOfficium: {
          office: 'Pasc1-2 Sancti/03-19 I. classis white []',
          masses: ['Pasc1-2 Sancti/03-19 G C Joseph [] white'],
        },
        decisions: ['annunciationAndJosephAfterEaster'],
      },
    ]),
  ],
  'Pâques le 31 mars : S. Joseph gardé le 19 mars, Annonciation transférée au lundi 8 avril': [
    {
      date: '2024-03-19',
      divinumOfficium: {
        office: 'Quad5-2 Sancti/03-19 I. classis white [Tempora/Quad5-2]',
        masses: ['Quad5-2 Sancti/03-19 G C Joseph [Tempora/Quad5-2] white'],
      },
    },
    {
      date: '2024-03-25',
      divinumOfficium: {
        office: 'Quad6-1 Tempora/Quad6-1 I. classis violet []',
        masses: ['Quad6-1 Tempora/Quad6-1 - - Quad5 [] violet'],
      },
    },
    {
      date: '2024-04-08',
      divinumOfficium: {
        office: 'Pasc1-1 Sancti/03-25 I. classis white []',
        masses: ['Pasc1-1 Sancti/03-25 G C Maria [] white'],
      },
    },
  ],
  'Pâques tardive : litanies le mardi 27 avril (T13)': [
    {
      date: '2038-04-27',
      divinumOfficium: {
        office: 'Pasc0-2 Tempora/Pasc0-2 Dies Octavæ I. classis white []',
        masses: ['Pasc0-2 Tempora/Pasc0-2 G C Pasch [] white'],
      },
      current: { masses: ['Pasc0-2 Tempora/Pasc0-2 G C Pasch [litaniae-majores] white'] },
      decisions: ['rogationsGreaterLitanies'],
    },
  ],
  'Année bissextile : clé du sanctoral, S. Matthias le 25 février': [
    {
      date: '2024-02-24',
      divinumOfficium: {
        office: 'Quad1-6 Tempora/Quad1-6 II. classis violet []',
        masses: ['Quad1-6 Tempora/Quad1-6 - - Quad [] violet', 'Quad1-6 Tempora/Quad1-6 - - Quad [] violet'],
      },
    },
    {
      date: '2024-02-25',
      divinumOfficium: {
        office: 'Quad2-0 Tempora/Quad2-0 I. classis violet []',
        masses: ['Quad2-0 Tempora/Quad2-0 - C Quad [] violet'],
      },
    },
    {
      date: '2024-02-29',
      divinumOfficium: {
        office: 'Quad2-4 Tempora/Quad2-4 III. classis violet []',
        masses: ['Quad2-4 Tempora/Quad2-4 - - Quad [] violet'],
      },
    },
    {
      date: '2048-02-24',
      divinumOfficium: {
        office: 'Quad1-1 Tempora/Quad1-1 III. classis violet []',
        masses: ['Quad1-1 Tempora/Quad1-1 - - Quad [] violet'],
      },
    },
    {
      date: '2048-02-25',
      divinumOfficium: {
        office: 'Quad1-2 Sancti/02-24 II. classis red [Tempora/Quad1-2]',
        masses: ['Quad1-2 Sancti/02-24 G C Apostolis [Tempora/Quad1-2] red'],
      },
    },
  ],
  'Annonciation empêchée (T11)': [
    {
      date: '2027-03-25',
      divinumOfficium: {
        office: 'Quad6-4 Tempora/Quad6-4r I. classis white []',
        masses: [
          'Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white',
          'Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
        ],
      },
      current: { office: 'Quad6-4 Tempora/Quad6-4r I. classis violet []' },
      decisions: ['triduumOfficeColor'],
    },
    {
      date: '2027-04-05',
      divinumOfficium: {
        office: 'Pasc1-1 Sancti/03-25 I. classis white []',
        masses: ['Pasc1-1 Sancti/03-25 G C Maria [] white'],
      },
    },
  ],
  'S. Joseph empêché par un dimanche (T12)': [
    {
      date: '2023-03-19',
      divinumOfficium: {
        office: 'Quad4-0 Tempora/Quad4-0 I. classis rose []',
        masses: ['Quad4-0 Tempora/Quad4-0 - C Quad [] rose'],
      },
      current: {
        office: 'Quad4-0 Tempora/Quad4-0 I. classis violet-or-rose []',
        masses: ['Quad4-0 Tempora/Quad4-0 - C Quad [] violet-or-rose'],
      },
      decisions: ['roseVestments'],
    },
    {
      date: '2023-03-20',
      divinumOfficium: {
        office: 'Quad4-1 Sancti/03-19 I. classis white [Tempora/Quad4-1]',
        masses: ['Quad4-1 Sancti/03-19 G C Joseph [Tempora/Quad4-1] white'],
      },
    },
    {
      date: '2028-03-20',
      divinumOfficium: {
        office: 'Quad3-1 Sancti/03-19 I. classis white [Tempora/Quad3-1]',
        masses: ['Quad3-1 Sancti/03-19 G C Joseph [Tempora/Quad3-1] white'],
      },
    },
  ],
  '8 décembre un dimanche : Immaculée avant le IIe dimanche de l’Avent': [
    {
      date: '2024-12-08',
      divinumOfficium: {
        office: 'Adv2-0 Sancti/12-08 I. classis white [Tempora/Adv2-0]',
        masses: ['Adv2-0 Sancti/12-08 G C Maria [Tempora/Adv2-0] white'],
      },
    },
  ],
  '2 novembre un dimanche : dimanche gardé, Défunts le 3 (messes 1 à 3)': [
    {
      date: '2025-11-02',
      divinumOfficium: {
        office: 'Pent21-0 Tempora/Pent21-0 II. classis green []',
        masses: ['Pent21-0 Tempora/Pent21-0 G C Trinitate [] green'],
      },
      decisions: ['allSoulsOnSunday'],
    },
    {
      date: '2025-11-03',
      divinumOfficium: {
        office: 'Pent21-1 Sancti/11-03sec I. classis black []',
        masses: [1, 2, 3].map((number) => `Pent21-1 Sancti/11-03secm${number} - - Defunctorum [] black`),
      },
      decisions: ['massNumbersShown'],
    },
  ],
  'Dimanches après l’Épiphanie reportés : Toussaint 2043': [
    {
      date: '2043-11-01',
      divinumOfficium: {
        office: 'Epi4-0 Sancti/11-01 I. classis white [Tempora/Epi4-0]',
        masses: ['PentEpi4-0 Sancti/11-01 G C Trinitate [Tempora/Epi4-0] white'],
      },
    },
  ],
  'Avent : 1er dimanche du 27 novembre au 3 décembre, 24 décembre un dimanche (T4), féries à 4.9': [
    ...['2022-11-27', '2023-12-03'].map((date) => ({
      date,
      divinumOfficium: {
        office: 'Adv1-0 Tempora/Adv1-0 I. classis violet []',
        masses: ['Adv1-0 Tempora/Adv1-0 - C Adv [] violet'],
      },
      current: { masses: ['Adv1-0 Tempora/Adv1-0 - C Trinitate [] violet'] },
      decisions: ['adventPreface'],
    })),
    {
      date: '2023-12-24',
      divinumOfficium: {
        office: 'Adv4-0 Sancti/12-24s I. classis violet []',
        masses: ['Adv4-0 Sancti/12-24s - C Adv [] violet'],
      },
      current: { masses: ['Adv4-0 Sancti/12-24s - C Trinitate [] violet'] },
      decisions: ['adventPreface'],
    },
    {
      date: '2026-12-18',
      divinumOfficium: {
        office: 'Adv3-5 Tempora/Adv3-5 II. classis violet []',
        masses: ['Adv3-5 Tempora/Adv3-5 - - Adv [] violet'],
      },
      current: { masses: ['Adv3-5 Tempora/Adv3-5 - - Communis [] violet'] },
      decisions: ['adventPreface'],
    },
  ],
  'Quatre-Temps de septembre : semaine 093': [
    {
      date: '2026-09-23',
      divinumOfficium: {
        office: 'Pent17-3 Tempora/Pent17-3 II. classis violet [Sancti/09-23]',
        masses: ['Pent17-3 Tempora/Pent17-3 - - Communis [Sancti/09-23] violet'],
      },
    },
    {
      date: '2022-09-21',
      divinumOfficium: {
        office: 'Pent15-3 Sancti/09-21 II. classis red [Tempora/Pent15-3]',
        masses: ['Pent15-3 Sancti/09-21 G C Apostolis [Tempora/Pent15-3] red'],
      },
    },
  ],
  'Christ-Roi (T2)': [
    {
      date: '2026-10-25',
      divinumOfficium: {
        office: 'Pent22-0 Sancti/10-DUr I. classis white []',
        masses: ['Pent22-0 Sancti/10-DUr G C Regis [] white'],
      },
    },
    {
      date: '2027-10-31',
      divinumOfficium: {
        office: 'Epi4-0 Sancti/10-DUr I. classis white []',
        masses: ['PentEpi4-0 Sancti/10-DUr G C Regis [] white'],
      },
    },
  ],
  'Triduum : « Full text », couleurs': [
    {
      date: '2026-04-02',
      divinumOfficium: {
        office: 'Quad6-4 Tempora/Quad6-4r I. classis white []',
        masses: [
          'Quad6-4 Tempora/Quad6-4rm1 G - Chrismatis [] white',
          'Quad6-4 Tempora/Quad6-4rm2 G - Quad5 [] white',
        ],
      },
      current: { office: 'Quad6-4 Tempora/Quad6-4r I. classis violet []' },
      decisions: ['triduumOfficeColor', 'massNumbersShown'],
    },
    {
      date: '2026-04-03',
      divinumOfficium: {
        office: 'Quad6-5 Tempora/Quad6-5r I. classis black []',
        masses: ['Quad6-5 Tempora/Quad6-5r - - - full-text [] black'],
      },
      current: { office: 'Quad6-5 Tempora/Quad6-5r I. classis violet []' },
      decisions: ['triduumOfficeColor', 'dayColorSource'],
    },
    {
      date: '2026-04-04',
      divinumOfficium: {
        office: 'Quad6-6 Tempora/Quad6-6r I. classis violet []',
        masses: ['Quad6-6 Tempora/Quad6-6r - - - full-text [] violet'],
      },
      decisions: ['easterVigilMassColor', 'dayColorSource'],
    },
  ],
  'Saint Nom un dimanche 5 janvier (T1)': ['2020-01-05', '2025-01-05'].map((date) => ({
    date,
    divinumOfficium: {
      office: 'Nat5 Tempora/Nat2-0 II. classis white []',
      masses: ['Nat5 Tempora/Nat2-0 G C Nat [] white'],
    },
    decisions: ['holyNamePlacement', 'holyNameSundayJanuary5Commemoration'],
  })),
  '13 janvier un dimanche, samedi 12': [
    {
      date: '2030-01-12',
      divinumOfficium: {
        office: 'Nat12 Sancti/01-12 IV. classis white []',
        masses: ['Nat12 Sancti/01-12 G - Epi [] white'],
      },
      current: {
        office: 'Nat12 Commune/C10b IV. classis white []',
        masses: ['Nat12 Commune/C10b G - Maria [] white'],
      },
      decisions: ['saturdayJanuary12Office'],
    },
    {
      date: '2030-01-13',
      divinumOfficium: {
        office: 'Epi1-0 Tempora/Epi1-0 II. classis white []',
        masses: ['Epi1-0 Tempora/Epi1-0 G C Epi [] white'],
      },
    },
  ],
  'Dimanche du 29 au 31 décembre': [
    {
      date: '2023-12-31',
      divinumOfficium: {
        office: 'Nat31 Tempora/Nat1-0 II. classis white []',
        masses: ['Nat31 Tempora/Nat1-0 G C Nat [] white'],
      },
      decisions: ['christmasOctaveSundayCommemoration'],
    },
  ],
  'S. Étienne et Saints Innocents : Credo (CR n. 475d)': [
    {
      date: '2026-12-26',
      divinumOfficium: {
        office: 'Nat26 Sancti/12-26 II. classis red [Tempora/Nat26]',
        masses: ['Nat26 Sancti/12-26 G C Nat [Tempora/Nat26] red'],
      },
      decisions: ['credoSecondClassFeasts'],
    },
    {
      date: '2026-12-28',
      divinumOfficium: {
        office: 'Nat28 Sancti/12-28r II. classis red [Tempora/Nat28]',
        masses: ['Nat28 Sancti/12-28r G C Nat [Tempora/Nat28] red'],
      },
      decisions: ['credoSecondClassFeasts'],
    },
  ],
  'Missions : messe du dimanche, mémoire de la Propagation': [
    {
      date: '2026-10-18',
      divinumOfficium: {
        office: 'Pent21-0 Tempora/Pent21-0 II. classis green [Sancti/10-18]',
        masses: ['Pent21-0 Tempora/Pent21-0 G C Trinitate [Sancti/10-18] green'],
      },
      decisions: ['missionSundayCollect'],
    },
    {
      date: '2024-10-20',
      divinumOfficium: {
        office: 'Pent22-0 Tempora/Pent22-0 II. classis green []',
        masses: ['Pent22-0 Tempora/Pent22-0 G C Trinitate [pro-fidei-propagatione] green'],
      },
      current: { masses: ['Pent22-0 Tempora/Pent22-0 G C Trinitate [] green'] },
      decisions: ['missionSundayCollect'],
    },
  ],
  'Rogations et S. Marc': [
    {
      date: '2025-04-25',
      divinumOfficium: {
        office: 'Pasc0-5 Tempora/Pasc0-5 Dies Octavæ I. classis white []',
        masses: ['Pasc0-5 Tempora/Pasc0-5 G C Pasch [] white'],
      },
      current: { masses: ['Pasc0-5 Tempora/Pasc0-5 G C Pasch [litaniae-majores] white'] },
      decisions: ['rogationsGreaterLitanies'],
    },
  ],
  '18 mai : oraison du couronnement': [
    {
      date: '2023-05-18',
      divinumOfficium: {
        office: 'Pasc5-4 Tempora/Pasc5-4 I. classis white []',
        masses: ['Pasc5-4 Tempora/Pasc5-4 G C Asc coronatio [] white'],
      },
      current: { masses: ['Pasc5-4 Tempora/Pasc5-4 G C Asc [] white'] },
      decisions: ['papalCoronationAnniversary'],
    },
    {
      date: '2023-05-19',
      divinumOfficium: {
        office: 'Pasc5-5 Sancti/05-19 III. classis white [Sancti/05-19o]',
        masses: ['Pasc5-5 Sancti/05-19 G - Asc [Sancti/05-19o] white'],
      },
      decisions: ['papalCoronationAnniversary'],
    },
    {
      date: '2026-05-18',
      divinumOfficium: {
        office: 'Pasc6-1 Sancti/05-18 III. classis red []',
        masses: ['Pasc6-1 Sancti/05-18 G - Asc coronatio [] red'],
      },
      current: { masses: ['Pasc6-1 Sancti/05-18 G - Asc [] red'] },
      decisions: ['papalCoronationAnniversary'],
    },
  ],
  '1er mai un dimanche : fête gardée, pas de transfert': [
    {
      date: '2022-05-01',
      divinumOfficium: {
        office: 'Pasc2-0 Sancti/05-01r I. classis white [Tempora/Pasc2-0]',
        masses: ['Pasc2-0 Sancti/05-01r G C Joseph [Tempora/Pasc2-0] white'],
      },
    },
  ],
  '16 juillet un samedi (T8)': [
    {
      date: '2022-07-16',
      divinumOfficium: {
        office: 'Pent05-6 Sancti/07-16sab IV. classis white []',
        masses: ['Pent05-6 Sancti/07-16sab G - Maria [] white'],
      },
    },
  ],
  'Nativité de S. Jean-Baptiste empêchée (T14)': [
    {
      date: '2022-06-24',
      divinumOfficium: {
        office: 'Pent02-5 Tempora/Pent02-5 I. classis white []',
        masses: ['Pent02-5 Tempora/Pent02-5 G C Cord [] white'],
      },
    },
    {
      date: '2022-06-25',
      divinumOfficium: {
        office: 'Pent02-6 Sancti/06-24 I. classis white []',
        masses: ['Pent02-6 Sancti/06-24 G C Baptista [] white'],
      },
    },
  ],
  '2 février un dimanche de Septuagésime (T10)': ['2042-02-02', '2048-02-02'].map((date) => ({
    date,
    divinumOfficium: {
      office: 'Quadp1-0 Sancti/02-02-quadp II. classis white []',
      masses: ['Quadp1-0 Sancti/02-02-quadp G C Nat [] white'],
    },
  })),
  '6 août et 9 novembre un dimanche (T7)': [
    {
      date: '2023-08-06',
      divinumOfficium: {
        office: 'Pent10-0 Sancti/08-06 II. classis white []',
        masses: ['Pent10-0 Sancti/08-06 G C Communis [] white'],
      },
    },
    {
      date: '2025-11-09',
      divinumOfficium: {
        office: 'Pent22-0 Sancti/11-09 II. classis white []',
        masses: ['Pent22-0 Sancti/11-09 G C Dedicatio [] white'],
      },
    },
  ],
  'Toussaint un dimanche': [
    {
      date: '2026-11-01',
      divinumOfficium: {
        office: 'Pent23-0 Sancti/11-01 I. classis white [Tempora/Pent23-0]',
        masses: ['Pent23-0 Sancti/11-01 G C Trinitate [Tempora/Pent23-0] white'],
      },
      decisions: ['firstClassFeastOnSundayPreface'],
    },
  ],
  'Écart de données de DO (rangs de la messe)': [
    {
      date: '2049-03-09',
      divinumOfficium: {
        office: 'Quad1-2 Tempora/Quad1-2 III. classis violet [Sancti/03-09]',
        masses: ['Quad1-2 Sancti/03-09 G - Quad [Tempora/Quad1-2] white'],
      },
      current: { masses: ['Quad1-2 Tempora/Quad1-2 - - Quad [Sancti/03-09] violet'] },
      decisions: ['massPrecedenceRanks'],
    },
  ],
};

/** Coquille de titre chez DO (`Epiiphaniam`, `Tempora/Epi4-1`) : messe blanche chez DO, verte ici. */
const TITLE_TYPO_DATES = ['2020-02-03', '2025-02-03'] as const;
const TITLE_TYPO_DIVINUM_OFFICIUM: DayKeys = {
  office: 'Epi4-1 Tempora/Epi4-1 IV. classis green [Sancti/02-03]',
  masses: ['Epi4-1 Tempora/Epi4-1 - - Communis [Sancti/02-03] white'],
};

describe('cas limites (ADR 0008, section 10.3)', () => {
  for (const [title, cases] of Object.entries(EDGE_CASES)) {
    describe(title, () => {
      test.each(cases)('$date', (edgeCase) => {
        const underDivinumOfficium = describeDay(edgeCase.date, { policy: 'divinum-officium' });
        expect(underDivinumOfficium).toEqual(edgeCase.divinumOfficium);
        expect(describeDay(edgeCase.date, {})).toEqual({ ...edgeCase.divinumOfficium, ...edgeCase.current });
        expect(listConsultedDecisions(edgeCase.date)).toEqual(
          expect.arrayContaining([...(edgeCase.decisions ?? [])]),
        );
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
      expect(describeDay(date, {})).toEqual(expected);
    },
  );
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

/** Dimanches entre la Pentecôte et l'Avent : clés du temporal de l'office et de la messe, sous DO. */
const SUNDAYS_AFTER_PENTECOST: Readonly<Record<number, { count: number; resumed: readonly number[] }>> = {
  2035: { count: 28, resumed: [3, 4, 5, 6] },
  2046: { count: 28, resumed: [3, 4, 5, 6] },
  2024: { count: 27, resumed: [4, 5, 6] },
  2027: { count: 27, resumed: [4, 5, 6] },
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
