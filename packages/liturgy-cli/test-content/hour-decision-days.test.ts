// Décisions des heures de l'office (lot L7 ; docs/office.md, section 3.6) sur la base publique : jours où le moteur les
// consulte et où leurs options divergent, 2020-2050, égaux au registre (`appliesOn`, `disagreesOn`) ; un exemple par
// option sur de vraies dates, valeurs de « do » lues chez Divinum Officium. La comparaison du calendrier et de la messe
// (`decisionDisagreements`) ne voit pas ces décisions : ce test seul garde leurs jours. Exige
// content/build/public.sqlite (npm run test:contenu).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeHour,
  computeHourOffice,
  convertDayOfYearToDate,
  countDaysInYear,
  DECISION_POINTS_OF_THE_HOURS,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  openHourContext,
  parseCivilDate,
  type DaySet,
  type EngineSettings,
  type HourOffice,
  type OfficeHour,
  type RubricDecisionId,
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
const data = readCalendarData(database.rows);
const FIDELITY: EngineSettings = { policy: 'divinum-officium', overrides: {} };
const HOUR_DECISIONS: ReadonlySet<string> = new Set(DECISION_POINTS_OF_THE_HOURS);

type Days = { readonly appliesOn: Set<string>; readonly disagreesOn: Set<string> };

const createDays = (): Days => ({ appliesOn: new Set(), disagreesOn: new Set() });

/** Paramètres d'un modèle de phrase (« {key} ») absents d'une étape. */
function listMissingParameters({ explanation }: HourOffice): string[] {
  return explanation.steps.flatMap(({ ruleId, parameters }) => {
    const names = [...getRuleCatalogueEntry(ruleId).summary.matchAll(/\{(\w+)\}/gu)].map(
      (match) => match[1]!,
    );
    return names.filter((name) => !Object.hasOwn(parameters, name)).map((name) => `${ruleId} {${name}}`);
  });
}

/** Jours de chaque décision des heures, à Laudes et à Vêpres, sous la politique de fidélité. */
function measureDays() {
  const days = new Map<string, Days>();
  const problems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      for (const hour of ['lauds', 'vespers'] as const) {
        const office = computeHourOffice(date, hour, data, FIDELITY);
        for (const problem of listMissingParameters(office)) problems.add(problem);
        for (const { decisionId, optionsDisagree } of office.explanation.decisions) {
          if (!HOUR_DECISIONS.has(decisionId)) continue;
          const key = `${decisionId}, ${hour}`;
          const found = days.get(key) ?? createDays();
          found.appliesOn.add(formatCivilDate(date));
          if (optionsDisagree) found.disagreesOn.add(formatCivilDate(date));
          days.set(key, found);
        }
      }
    }
  }
  return { days, problems: [...problems] };
}

/** Jours mesurés face à ceux du registre : la liste, ou le nombre. */
function expectDaySet(found: ReadonlySet<string>, expected: DaySet, label: string): void {
  if (expected.kind === 'measured') expect(found.size, label).toBe(expected.expectedCount);
  else expect([...found].sort(), label).toEqual([...expected.dates].sort());
}

/** Heure dont le registre compte les jours : Vêpres, sauf la semaine du mois, qui vaut toute la journée. */
const hourOf = (id: RubricDecisionId): OfficeHour =>
  id === 'monthWeeksOctoberNovember' ? 'lauds' : 'vespers';

describe('jours des décisions des heures, 2020-2050 (politique de fidélité)', () => {
  let measured: ReturnType<typeof measureDays>;
  beforeAll(() => {
    measured = measureDays();
  }, 600_000);

  test.each(DECISION_POINTS_OF_THE_HOURS)('%s : jours du registre', (id) => {
    const { appliesOn, disagreesOn } = getRubricDecision(id);
    const found = measured.days.get(`${id}, ${hourOf(id)}`) ?? createDays();
    expectDaySet(found.appliesOn, appliesOn, `${id}, appliesOn`);
    // Une seule option : jamais de divergence.
    if (disagreesOn === null) expect([...found.disagreesOn], id).toEqual([]);
    else expectDaySet(found.disagreesOn, disagreesOn, `${id}, disagreesOn`);
  });

  test('à Laudes, la semaine du mois seulement ; aux Vêpres, elle compte aussi le lendemain', () => {
    const lauds = [...measured.days.keys()].filter((key) => key.endsWith(', lauds'));
    expect(lauds).toEqual(['monthWeeksOctoberNovember, lauds']);
    expect(measured.days.get('monthWeeksOctoberNovember, vespers')?.appliesOn.size).toBe(937);
  });

  test('chaque phrase de l’explication a ses paramètres', () => {
    expect(measured.problems).toEqual([]);
  });
});

describe('`monthWeeksOctoberNovember` : ce que l’option change dans les Vêpres, 2020-2050', () => {
  const REGISTER = readFileSync(
    fileURLToPath(new URL('../../../docs/decisions-rubriques.md', import.meta.url)),
    'utf8',
  );
  const texts = createTextLookup(database.rows);
  const CURRENT: EngineSettings = { policy: 'current', overrides: {} };
  const LAST_WEEKS: EngineSettings = {
    policy: 'current',
    overrides: { monthWeeksOctoberNovember: 'last-weeks-omitted' },
  };

  /** Texte des parties que l'option change, un soir donné. */
  function listChangedParts(date: string, office: HourOffice): readonly string[] {
    const compose = (settings: EngineSettings, chosen: HourOffice) =>
      new Map(
        composeHour(openHourContext(chosen, { data, texts, settings })).parts.map(({ key, blocks }) => [
          key,
          JSON.stringify(blocks),
        ]),
      );
    const before = compose(CURRENT, office);
    const other = computeHourOffice(parseCivilDate(date), 'vespers', data, LAST_WEEKS);
    const after = compose(LAST_WEEKS, other);
    return [...before].filter(([key, text]) => after.get(key) !== text).map(([key]) => key);
  }

  test('l’antienne du Magníficat de 102 samedis soir, dont quatre dans une mémoire ; le registre le dit', () => {
    const evenings = new Map<string, readonly string[]>();
    for (let year = 2020; year <= 2050; year += 1) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
        const date = convertDayOfYearToDate(year, dayOfYear);
        const office = computeHourOffice(date, 'vespers', data, CURRENT);
        const trace = office.explanation.decisions.find(
          ({ decisionId }) => decisionId === 'monthWeeksOctoberNovember',
        );
        if (trace?.optionsDisagree !== true) continue;
        const changed = listChangedParts(formatCivilDate(date), office);
        if (changed.length > 0) evenings.set(`${formatCivilDate(date)} ${office.dayOfWeek}`, changed);
      }
    }
    const ofCanticle = [...evenings.values()].filter((keys) => keys.join() === 'gospel-canticle').length;
    const ofMemory = [...evenings.values()].filter((keys) => keys.join() === 'commemorations').length;
    expect([evenings.size, ofCanticle, ofMemory]).toEqual([102, 98, 4]);
    expect([...evenings.keys()].filter((evening) => !evening.endsWith(' 6'))).toEqual([]);
    const row = REGISTER.split('\n').find((line) =>
      line.startsWith('| `monthWeeksOctoberNovember` | `do` | `last-weeks-omitted` |'),
    );
    expect(row).toContain(`\`hours.vespers.canticle\` ${ofCanticle},`);
    expect(row).toContain(`\`hours.vespers.commemorationTexts\` ${ofMemory} |`);
    expect(row).toContain(`\`hours.vespers.text\` ${evenings.size},`);
  }, 300_000);
});

/** Ce qu'une option peut changer dans une heure. */
type Outcome = {
  readonly file: string;
  readonly side: 1 | 2 | 3;
  readonly concurrent: string | null;
  readonly memories: readonly string[];
  readonly monthWeek: string | null;
};

type Example = {
  readonly id: RubricDecisionId;
  readonly date: string;
  readonly hour?: OfficeHour;
  readonly outcomes: Readonly<Record<string, Partial<Outcome>>>;
};

function readOutcome(office: HourOffice): Outcome {
  return {
    file: office.file,
    side: office.side,
    concurrent: office.concurrent?.file ?? null,
    memories: office.commemorations.map(({ id }) => id),
    monthWeek: office.monthWeek,
  };
}

/**
 * Exemples, option par option. Valeur de « do » : celle de l'oracle des heures (2020-2050), ou d'un script Perl jetable
 * du lot L7 pour les années hors de la plage (1er mai 2391, 31 mai 2051). Les autres options ne sont pas chez DO.
 */
const EXAMPLES: readonly Example[] = [
  {
    // S. Matthieu, mercredi des Quatre-Temps.
    id: 'septemberEmberUnderMatthew',
    date: '2022-09-21',
    outcomes: { do: { memories: [] }, 'laudes-and-vespers': { memories: ['Tempora/Pent15-3'] } },
  },
  {
    // Précieux Sang, puis Sacré-Cœur.
    id: 'sameClassConcurrence',
    date: '2038-07-01',
    outcomes: {
      do: { file: 'Tempora/Pent02-5', side: 1, concurrent: null, memories: [] },
      'preceding-day': { file: 'Sancti/07-01', side: 3, concurrent: null, memories: [] },
    },
  },
  {
    // S. Joseph artisan, puis l'Ascension.
    id: 'sameClassConcurrence',
    date: '2391-05-01',
    outcomes: {
      do: { file: 'Tempora/Pasc5-4', side: 1, concurrent: 'Sancti/05-01r', memories: [] },
      'preceding-day': {
        file: 'Sancti/05-01r',
        side: 3,
        concurrent: 'Tempora/Pasc5-4',
        memories: ['Tempora/Pasc5-4'],
      },
    },
  },
  {
    id: 'laurenceVigilSecondVespers',
    date: '2024-08-09',
    outcomes: { do: { file: 'Sancti/08-09t', side: 3 } },
  },
  {
    // La Transfiguration à la place d'un dimanche : aucune mémoire de lui.
    id: 'lordsFeastReplacingSundayConcurrence',
    date: '2023-08-05',
    outcomes: { do: { file: 'Sancti/08-06', side: 1, concurrent: null, memories: [] } },
  },
  {
    // Samedi in Albis.
    id: 'firstClassOctaveDaysConcurrence',
    date: '2026-04-11',
    outcomes: {
      do: { file: 'Tempora/Pasc1-0', side: 1, concurrent: null, memories: [] },
      'preceding-day': {
        file: 'Tempora/Pasc0-6',
        side: 3,
        concurrent: 'Tempora/Pasc1-0',
        memories: ['Tempora/Pasc1-0'],
      },
    },
  },
  {
    // Samedi de la Pentecôte : la Trinité sous les deux options.
    id: 'firstClassOctaveDaysConcurrence',
    date: '2026-05-30',
    outcomes: {
      do: { file: 'Tempora/Pent01-0r', side: 1, memories: [] },
      'preceding-day': { file: 'Tempora/Pent01-0r', side: 1, memories: [] },
    },
  },
  {
    // La Toussaint un dimanche : ses secondes Vêpres, rien des Défunts.
    id: 'allSoulsFirstVespers',
    date: '2026-11-01',
    outcomes: { do: { file: 'Sancti/11-01', side: 3, concurrent: null, memories: ['Tempora/Pent23-0'] } },
  },
  {
    // Dimanche 7 décembre, puis la fête.
    id: 'immaculateConceptionVespers',
    date: '2025-12-07',
    outcomes: { do: { file: 'Tempora/Adv2-0', side: 3, memories: ['Sancti/12-08'] } },
  },
  {
    // La fête un samedi, puis le dimanche.
    id: 'immaculateConceptionVespers',
    date: '2029-12-08',
    outcomes: { do: { file: 'Sancti/12-08', side: 3, memories: ['Tempora/Adv2-0'] } },
  },
  {
    // Veille de la fête dite un dimanche.
    id: 'immaculateConceptionVespers',
    date: '2024-12-07',
    outcomes: { do: { file: 'Sancti/12-08', side: 1, memories: ['Tempora/Adv2-0'] } },
  },
  {
    // Premier dimanche d'octobre le 4 : la IIIe semaine est omise (VAR n. 38).
    id: 'monthWeeksOctoberNovember',
    date: '2026-10-20',
    hour: 'lauds',
    outcomes: { do: { monthWeek: '104-2' }, 'last-weeks-omitted': { monthWeek: '103-2' } },
  },
  {
    id: 'newYearsEveConcurrence',
    date: '2026-12-31',
    outcomes: {
      do: { file: 'Sancti/01-01', side: 1, concurrent: null, memories: [] },
      'commemorate-day': { file: 'Sancti/01-01', concurrent: 'Tempora/Nat31', memories: ['Tempora/Nat31'] },
    },
  },
  {
    // Un dimanche : la mémoire est celle du dimanche.
    id: 'newYearsEveConcurrence',
    date: '2023-12-31',
    outcomes: { do: { memories: [] }, 'commemorate-day': { memories: ['Tempora/Nat1-0'] } },
  },
  {
    // Fête-Dieu, puis S. Jean-Baptiste.
    id: 'concurrentUnderHighestRank',
    date: '2038-06-24',
    outcomes: {
      do: { file: 'Tempora/Pent01-4', side: 3, concurrent: 'Sancti/06-24', memories: [] },
      'commemorate-following-day': { concurrent: 'Sancti/06-24', memories: ['Sancti/06-24'] },
    },
  },
  {
    // Marie Reine, puis la Fête-Dieu : la mémoire n'est dite sous aucune option.
    id: 'secondClassFeastBeforeFirstClass',
    date: '2051-05-31',
    outcomes: {
      do: { file: 'Tempora/Pent01-4', side: 1, concurrent: 'Sancti/05-31', memories: [] },
      'nothing-of-day': { file: 'Tempora/Pent01-4', side: 1, concurrent: null, memories: [] },
    },
  },
  {
    // Premier dimanche d'août 2023, remplacé par la Transfiguration.
    id: 'eveningMonthWeek',
    date: '2023-08-05',
    outcomes: { do: { monthWeek: null }, 'office-week': { monthWeek: '081-0' } },
  },
];

describe('exemples des décisions des heures, une fois par option', () => {
  const cases = EXAMPLES.flatMap(({ id, date, hour = 'vespers', outcomes }) =>
    Object.entries(outcomes).map(([option, expected]) => ({ id, date, hour, option, expected })),
  );

  test.each(cases)('$id, $date, $hour : $option', ({ id, date, hour, option, expected }) => {
    const settings: EngineSettings = { policy: 'divinum-officium', overrides: { [id]: option } };
    const office = computeHourOffice(parseCivilDate(date), hour, data, settings);
    expect(readOutcome(office)).toMatchObject(expected);
    const trace = office.explanation.decisions.find(({ decisionId }) => decisionId === id);
    expect(trace?.option).toBe(option);
  });

  // `holyWeekAntiphonAlleluia` : aucun texte de la Semaine sainte n'a le mot (office-psalms.test.ts) ; ses deux options
  // sont essayées sans base, sur un texte de remplissage.
  test('chaque décision des heures a ses exemples, chaque option le sien', () => {
    const missing = DECISION_POINTS_OF_THE_HOURS.filter((id) => id !== 'holyWeekAntiphonAlleluia').flatMap(
      (id) =>
        Object.keys(getRubricDecision(id).options).filter(
          (option) =>
            !EXAMPLES.some((example) => example.id === id && Object.hasOwn(example.outcomes, option)),
        ),
    );
    expect(missing).toEqual([]);
  });
});
