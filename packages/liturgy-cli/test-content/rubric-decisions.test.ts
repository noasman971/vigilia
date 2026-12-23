// Exemples des décisions de rubriques sur la base publique (ADR 0008, section 7.4, point 2 ; lot P15) :
// pour chaque exemple, la vraie date, une fois par option. Chaque option est imposée sous la politique
// de fidélité (`divinum-officium`, toutes les autres décisions à `do`), sauf réglages notés : la valeur
// observée sous `do` est celle de DO, lue dans l'oracle (sortie de `liturgie:oracle`, copie de DO au
// commit épinglé) le 11 décembre 2026 (`MEASURED_ON`), pour la clé de la comparaison notée (`oracle`).
// Les années hors de 2020-2050 (2079) viennent d'un oracle calculé à part le même jour
// (`npm run liturgie:oracle -- --from 2079 --to 2079 --propers --output <dossier>`). Un texte des
// propres est observé par l'empreinte sha256 du texte composé par le moteur (aucun texte ici) ; sous
// `do`, la comparaison l'a trouvé égal à celui de l'oracle le même jour.
//
// Chaque entrée de la phase 2 à deux options ou plus (désaccords, deux affichages, deux entrées
// latentes) a au moins un exemple (méta-test de
// `tools/reference/test/liturgy/decision-register-files.test.ts`). Un désaccord dont les options ne
// divergent aucun jour de 2020-2050 a un exemple d'un jour où il est consulté, options d'accord, ou d'un
// jour de 2079 ; `lordsFeastsList`, jamais consultée, a un test à part. Exemples sans valeur d'oracle
// (`oracle: null`) : `massNumbersShown` (affichage, hors des clés comparées) et
// `coronationOnMissionSunday` (réglages de l'utilisateur, que l'oracle n'a pas).
// Exige content/build/public.sqlite (npm run test:contenu).
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  computeDayInDomain,
  computeLaudesCommemorations,
  computeOfficeColor,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  formatVestmentColor,
  getRubricDecision,
  listAppliedDecisions,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type AppliedDecision,
  type EngineSettingsInput,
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
const texts = createTextLookup(database.rows);

/** Date de la mesure des valeurs de DO dans l'oracle. */
const MEASURED_ON = '2026-12-11';

/** Ce qu'observe un exemple : une valeur de l'office, de la première messe, ou du plan. */
type Observation =
  | 'office.winner'
  | 'office.laudesCommemorations'
  | 'office.color'
  | 'office.colorRule'
  | 'mass.file'
  | 'mass.commemorations'
  | 'mass.credo'
  | 'mass.preface'
  | 'mass.lastGospel'
  | 'mass.hancIgitur'
  | 'mass.coronation'
  | 'mass.propagation'
  | 'mass.color'
  | 'mass.colorRule'
  | 'mass.colorParts'
  | 'mass.propers.Oratio'
  | 'mass.propers.Secreta'
  | 'plan.shownMassNumber';

/** Un exemple : date, valeurs observées sous chaque option, trace de la décision. */
type DecisionExampleWithBase = {
  readonly decisionId: RubricDecisionId;
  readonly date: string;
  /** Réglages ajoutés à la politique de fidélité (exemple latent, réglé par l'utilisateur). */
  readonly settings?: Omit<EngineSettingsInput, 'policy'>;
  /** Par observation, la valeur sous chaque option du registre. */
  readonly values: Partial<Record<Observation, Readonly<Record<string, unknown>>>>;
  /** Issue décrite de chaque option, telle que la trace la note (`AppliedDecision.outcomes`). */
  readonly outcomes: Readonly<Record<string, string>>;
  /** Clé de la comparaison dont la valeur de DO (oracle) égale celle de `do` ; `null` sans clé. */
  readonly oracle: string | null;
};

const EXAMPLES: readonly DecisionExampleWithBase[] = [
  // Calendrier.
  {
    decisionId: 'massPrecedenceRanks',
    date: '2049-03-09',
    values: { 'mass.file': { do: 'Sancti/03-09', 'office-ranks': 'Tempora/Quad1-2' } },
    outcomes: { do: 'Sancti/03-09', 'office-ranks': 'Tempora/Quad1-2' },
    oracle: 'missa:1|winner',
  },
  {
    decisionId: 'holyNameSundayJanuary5Commemoration',
    date: '2020-01-05',
    values: {
      'office.laudesCommemorations': { do: [], commemorate: ['Sancti/01-05cc'] },
      'mass.commemorations': { do: [], commemorate: ['Sancti/01-05cc'] },
    },
    outcomes: { do: 'Sancti/01-05cc ôté', commemorate: 'Sancti/01-05cc gardé pour une mémoire' },
    oracle: 'missa:1|commemorations',
  },
  {
    decisionId: 'saturdayJanuary12Office',
    date: '2030-01-12',
    values: {
      'office.winner': { do: 'Sancti/01-12', 'saturday-office': 'Commune/C10b' },
      'mass.preface': { do: 'Epi', 'saturday-office': 'Maria' },
    },
    outcomes: { do: 'Sancti/01-12 (férie)', 'saturday-office': 'office de la Vierge le samedi' },
    oracle: 'horas|winner',
  },
  {
    decisionId: 'christmasOctaveSundayCommemoration',
    date: '2023-12-31',
    values: { 'office.laudesCommemorations': { do: [], 'octave-day': ['Tempora/Nat31'] } },
    outcomes: { do: 'Tempora/Nat31 vide', 'octave-day': 'Tempora/Nat31 lu, rang 5' },
    oracle: 'horas|laudesCommemorations',
  },
  {
    decisionId: 'annunciationAndJosephAfterEaster',
    date: '2035-04-02',
    values: {
      'office.winner': { do: 'Sancti/03-25', 'joseph-first': 'Sancti/03-19' },
      'mass.preface': { do: 'Maria', 'joseph-first': 'Joseph' },
    },
    outcomes: { do: '04-02=03-25', 'joseph-first': '04-02=03-19' },
    oracle: 'horas|winner',
  },
  {
    // Options d'accord chaque jour de 2020-2050 (mesuré au lot P11) : jour consulté.
    decisionId: 'seasonCommemoration',
    date: '2020-12-04',
    values: {
      'office.laudesCommemorations': {
        do: ['Tempora/Adv1-5', 'Sancti/12-04o'],
        'listed-season-days': ['Tempora/Adv1-5', 'Sancti/12-04o'],
      },
    },
    outcomes: { do: 'Tempora/Adv1-5', 'listed-season-days': 'Tempora/Adv1-5' },
    oracle: 'horas|laudesCommemorations',
  },
  {
    // Latente : aucun jour en 2020-2050 ; 2079 (oracle calculé à part).
    decisionId: 'ascensionVigilMassRank',
    date: '2079-05-31',
    values: {
      'mass.file': { do: 'Tempora/Pasc5-3', feast: 'Sancti/05-31' },
      'mass.credo': { do: false, feast: true },
    },
    outcomes: { do: 'Tempora/Pasc5-3', feast: 'Sancti/05-31' },
    oracle: 'missa:1|winner',
  },
  // Commémoraisons.
  {
    decisionId: 'missionSundayCollect',
    date: '2021-10-24',
    values: {
      'mass.commemorations': { do: ['pro-fidei-propagatione'], 'sub-unica': [] },
      'mass.propagation': { do: 'commemoration', 'sub-unica': 'sub-unica' },
      'mass.propers.Oratio': {
        do: '61ccb9f4cac70a035d5b5550e20f54de7ba8b4f1e15cc7f55858425c8b4fdb71',
        'sub-unica': '9881c59708c49285117255f35824dc08958aa2cd4e61813533dffcef7cdb7c23',
      },
    },
    outcomes: {
      do: 'sanctoral du jour ; oraison de la Propagation : commemoration',
      'sub-unica': 'sanctoral du jour ; oraison de la Propagation : sub-unica',
    },
    oracle: 'missa:1|commemorations',
  },
  {
    decisionId: 'rogationsGreaterLitanies',
    date: '2021-04-25',
    values: { 'mass.commemorations': { do: ['Sancti/04-25'], privileged: ['litaniae-majores'] } },
    outcomes: { do: 'Sancti/04-25', privileged: 'litaniae-majores' },
    oracle: 'missa:1|commemorations',
  },
  {
    decisionId: 'papalCoronationAnniversary',
    date: '2020-05-18',
    values: { 'mass.coronation': { do: true, 'may-18-with-impediments': true, configured: false } },
    outcomes: { do: 'dite (N.)', 'may-18-with-impediments': 'dite (N.)', configured: 'omise' },
    oracle: 'missa:1|coronatio',
  },
  {
    // Ascension le 18 mai 2023 : l'oraison empêchée est renvoyée au lendemain.
    decisionId: 'papalCoronationAnniversary',
    date: '2023-05-19',
    values: { 'mass.coronation': { do: false, 'may-18-with-impediments': true, configured: false } },
    outcomes: { do: 'omise', 'may-18-with-impediments': 'dite (N.)', configured: 'omise' },
    oracle: 'missa:1|coronatio',
  },
  {
    // Latente : jamais en 2020-2050 sans réglage. Couronnement réglé au 24 octobre, dimanche des
    // Missions en 2021, sous sub-unica et configured (réglages de l'utilisateur : l'oracle n'en a pas).
    // Pas un 18 octobre : S. Luc y prend la seule mémoire admise, la Propagation n'est dite sous aucune
    // option, et les deux options donnent la même messe (relecture de P15).
    decisionId: 'coronationOnMissionSunday',
    date: '2021-10-24',
    settings: {
      papalCoronation: { month: 10, day: 24 },
      overrides: { missionSundayCollect: 'sub-unica', papalCoronationAnniversary: 'configured' },
    },
    values: {
      'mass.coronation': { do: true, 'coronation-only': true },
      'mass.propagation': { do: 'commemoration', 'coronation-only': 'omitted' },
      'mass.commemorations': { do: ['pro-fidei-propagatione'], 'coronation-only': [] },
      'mass.propers.Oratio': {
        do: '25804f3c25a12431e8cc0edf0f7d1c9481a330f272f104fa5743c7a066a9cc43',
        'coronation-only': '3e674e6d18da8d7bdfaf6467c1b55269bd57c23d10bade4217e4e9862e516892',
      },
    },
    outcomes: {
      do: 'Propagation de la foi dite en mémoire',
      'coronation-only': 'Propagation de la foi omise',
    },
    oracle: null,
  },
  {
    // Options d'accord chaque jour de 2020-2050 (mesuré au lot P11) : jour consulté, deux mémoires.
    decisionId: 'commemorationOrder',
    date: '2020-12-04',
    values: {
      'office.laudesCommemorations': {
        do: ['Tempora/Adv1-5', 'Sancti/12-04o'],
        'precedence-table': ['Tempora/Adv1-5', 'Sancti/12-04o'],
      },
    },
    outcomes: {
      do: 'Tempora/Adv1-5, Sancti/12-04o',
      'precedence-table': 'Tempora/Adv1-5, Sancti/12-04o',
    },
    oracle: 'horas|laudesCommemorations',
  },
  {
    // Jamais trois mémoires en 2020-2050 ; 14 avril 2079, vendredi de la Passion (oracle calculé à part).
    decisionId: 'commemorationCountLowerClasses',
    date: '2079-04-14',
    values: {
      'office.laudesCommemorations': {
        do: ['Sancti/04-14', 'Sancti/04-14t', 'Tempora/Quad5-5Feria#Commemoratio'],
        two: ['Sancti/04-14', 'Sancti/04-14t'],
      },
      'mass.commemorations': {
        do: ['Sancti/04-14', 'Tempora/Quad5-5Feria#Commemoratio', 'Sancti/04-14t'],
        two: ['Sancti/04-14', 'Tempora/Quad5-5Feria#Commemoratio'],
      },
    },
    outcomes: {
      do: 'Sancti/04-14, Sancti/04-14t, Tempora/Quad5-5Feria#Commemoratio',
      two: 'Sancti/04-14, Sancti/04-14t',
    },
    oracle: 'horas|laudesCommemorations',
  },
  {
    // Options d'accord chaque jour de 2020-2050 (mesuré au lot P11) : jour consulté.
    decisionId: 'massCommemorationLimitChoice',
    date: '2020-03-04',
    values: { 'mass.commemorations': { do: ['Sancti/03-04'], 'first-by-order': ['Sancti/03-04'] } },
    outcomes: { do: 'Sancti/03-04', 'first-by-order': 'Sancti/03-04' },
    oracle: 'missa:1|commemorations',
  },
  {
    decisionId: 'secretPostcommunionCommemorations',
    date: '2020-05-20',
    values: {
      'mass.propers.Secreta': {
        do: 'd3e49e47d8fa24af2ee9d22a37cad8dd9a06f7dd01526bcabaf21634159d7143',
        'same-as-collect': '31c8198c2f06308f7960e8d3175d9b4b79a605d5d3feaf3066ff26803efcf2e0',
      },
    },
    outcomes: { do: 'aucune', 'same-as-collect': 'Sancti/05-20' },
    oracle: 'missa:1|propers.Secreta',
  },
  // Messe.
  {
    decisionId: 'credoSecondClassFeasts',
    date: '2020-08-10',
    values: { 'mass.credo': { do: true, 'listed-feasts-only': false } },
    outcomes: { do: 'Credo', 'listed-feasts-only': 'sans Credo' },
    oracle: 'missa:1|credo',
  },
  {
    decisionId: 'credoThirdClassMarianFeasts',
    date: '2020-02-11',
    values: { 'mass.credo': { do: true, 'no-credo': false } },
    outcomes: { do: 'Credo', 'no-credo': 'sans Credo' },
    oracle: 'missa:1|credo',
  },
  {
    decisionId: 'adventPreface',
    date: '2020-11-29',
    values: { 'mass.preface': { do: 'Adv', 'trinity-or-common': 'Trinitate' } },
    outcomes: { do: 'Adv', 'trinity-or-common': 'Trinitate' },
    oracle: 'missa:1|preface',
  },
  {
    decisionId: 'dataPrefaces',
    date: '2020-06-11',
    values: { 'mass.preface': { do: 'Sacramento', 'ignore-data-prefaces': 'Communis' } },
    outcomes: { do: 'Sacramento', 'ignore-data-prefaces': 'Communis' },
    oracle: 'missa:1|preface',
  },
  {
    decisionId: 'prefaceFromCommemoration',
    date: '2020-07-16',
    values: { 'mass.preface': { do: 'Maria', never: 'Communis' } },
    outcomes: { do: 'Maria', never: 'Communis' },
    oracle: 'missa:1|preface',
  },
  {
    decisionId: 'firstClassFeastOnSundayPreface',
    date: '2020-11-01',
    values: { 'mass.preface': { do: 'Trinitate', common: 'Communis' } },
    outcomes: { do: 'Trinitate', common: 'Communis' },
    oracle: 'missa:1|preface',
  },
  {
    decisionId: 'saturdayOfOurLadyChristmastidePreface',
    date: '2020-01-04',
    values: { 'mass.preface': { do: 'Maria', 'christmas-january-2-5': 'Nat' } },
    outcomes: { do: 'Maria', 'christmas-january-2-5': 'Nat' },
    oracle: 'missa:1|preface',
  },
  {
    decisionId: 'palmSundayLastGospel',
    date: '2020-04-05',
    values: { 'mass.lastGospel': { do: null, 'proper-without-procession': 'Proprium' } },
    outcomes: { do: 'aucun', 'proper-without-procession': 'Proprium' },
    oracle: 'missa:1|lastGospel',
  },
  {
    decisionId: 'pentecostVigilHancIgitur',
    date: '2020-05-30',
    values: { 'mass.hancIgitur': { do: null, 'from-vigil': 'H-Pent' } },
    outcomes: { do: 'ordinaire', 'from-vigil': 'H-Pent' },
    oracle: 'missa:1|hancIgitur',
  },
  {
    // Affichage : la messe montrée n'est pas une clé de la comparaison.
    decisionId: 'massNumbersShown',
    date: '2020-11-02',
    values: { 'plan.shownMassNumber': { do: 1, 'choose-per-day': null } },
    outcomes: { do: 'messe 1', 'choose-per-day': 'au choix' },
    oracle: null,
  },
  // Couleur.
  {
    decisionId: 'roseVestments',
    date: '2020-03-22',
    values: {
      'office.color': { do: 'rose', 'violet-or-rose': 'violet-or-rose' },
      'mass.color': { do: 'rose', 'violet-or-rose': 'violet-or-rose' },
    },
    outcomes: { do: 'rose', 'violet-or-rose': 'violet ou rose' },
    oracle: 'missa:1|color',
  },
  {
    // DO ne donne qu'une couleur (violet) ; les parties ne sont pas une clé de la comparaison.
    decisionId: 'dayColorSource',
    date: '2020-04-05',
    values: {
      'mass.color': { do: 'violet', 'office-and-mass': 'violet' },
      'mass.colorParts': { do: [], 'office-and-mass': ['blessing-and-procession:red', 'mass:violet'] },
    },
    outcomes: {
      do: 'violet',
      'office-and-mass': 'violet (bénédiction et procession des rameaux : rouge ; messe : violet)',
    },
    oracle: 'missa:1|color',
  },
  {
    decisionId: 'triduumOfficeColor',
    date: '2020-04-09',
    values: { 'office.color': { do: 'white', violet: 'violet' } },
    outcomes: { do: 'blanc', violet: 'violet' },
    oracle: 'horas|color',
  },
  {
    decisionId: 'easterVigilMassColor',
    date: '2020-04-11',
    values: { 'mass.color': { do: 'violet', 'paschal-white': 'white' } },
    outcomes: { do: 'violet', 'paschal-white': 'blanc' },
    oracle: 'missa:1|color',
  },
  {
    decisionId: 'pentecostVigilOfficeColor',
    date: '2020-05-30',
    values: { 'office.color': { do: 'red', 'white-until-mass': 'white' } },
    outcomes: {
      do: 'rouge',
      'white-until-mass': 'blanc (heures avant la messe : blanc ; heures depuis la messe : rouge)',
    },
    oracle: 'horas|color',
  },
  {
    // Blanc sous les deux options : seule la règle citée change (fête du Seigneur, n. 120a).
    decisionId: 'sacredHeartColor',
    date: '2020-06-19',
    values: {
      'mass.color': { do: 'white', 'lords-feast': 'white' },
      'mass.colorRule': { do: 'color.divinum-officium-title', 'lords-feast': 'color.lords-feast' },
    },
    outcomes: { do: 'autre fête', 'lords-feast': 'fête du Seigneur' },
    oracle: 'missa:1|color',
  },
  {
    decisionId: 'dedicationFeasts',
    date: '2020-11-18',
    values: {
      'office.color': { do: 'white', 'all-dedications': 'white' },
      'office.colorRule': { do: 'color.divinum-officium-title', 'all-dedications': 'color.lords-feast' },
    },
    outcomes: { do: 'autre fête', 'all-dedications': 'fête du Seigneur' },
    oracle: 'horas|color',
  },
  {
    decisionId: 'trinityAndCorpusChristiColor',
    date: '2020-06-07',
    values: {
      'mass.color': { do: 'white', 'lords-feast': 'white' },
      'mass.colorRule': { do: 'color.divinum-officium-title', 'lords-feast': 'color.lords-feast' },
    },
    outcomes: { do: 'autre fête', 'lords-feast': 'fête du Seigneur' },
    oracle: 'missa:1|color',
  },
];

/** Tout ce qu'un exemple peut observer d'un jour, sous des réglages, et les décisions consultées. */
function observeDay(date: string, input: EngineSettingsInput) {
  const settings = parseEngineSettings(input);
  const civilDate = parseCivilDate(date);
  const context = { settings, recorder: createExplanationRecorder() };
  const office = computeDayInDomain(civilDate, 'horas', data, context);
  const laudes = computeLaudesCommemorations(office, data, context).map((item) => item.id);
  const officeColor = computeOfficeColor(office, context);
  const plan = planMass(civilDate, data, settings);
  const mass = plan.masses[0]!;
  const composed = composeMass(plan, mass.massNumber, data, texts, settings);
  const fingerprint = (section: string) => {
    const text = composed.sections.find((item) => item.section === section)?.text;
    return text === undefined ? null : createHash('sha256').update(text).digest('hex');
  };
  const values: Record<Observation, unknown> = {
    'office.winner': office.precedence.winnerFile,
    'office.laudesCommemorations': laudes,
    'office.color': formatVestmentColor(officeColor),
    'office.colorRule': officeColor?.ruleId ?? null,
    'mass.file': mass.file,
    'mass.commemorations': mass.commemorations.map((item) => item.id),
    'mass.credo': mass.credo,
    'mass.preface': mass.preface,
    'mass.lastGospel': mass.lastGospel,
    'mass.hancIgitur': mass.hancIgitur,
    'mass.coronation': mass.coronation !== null,
    'mass.propagation': mass.propagation,
    'mass.color': formatVestmentColor(mass.color),
    'mass.colorRule': mass.color?.ruleId ?? null,
    'mass.colorParts': (mass.color?.parts ?? []).map((part) => `${part.part}:${part.color}`),
    'mass.propers.Oratio': fingerprint('Oratio'),
    'mass.propers.Secreta': fingerprint('Secreta'),
    'plan.shownMassNumber': plan.shownMassNumber,
  };
  const decisions: AppliedDecision[] = [
    ...listAppliedDecisions(context.recorder),
    ...plan.explanation.decisions,
    ...plan.masses.flatMap((item) => item.explanation.decisions),
    ...composed.explanation.decisions,
  ];
  return { values, decisions };
}

/** Réglages d'un exemple sous une option : politique de fidélité, réglages notés, option imposée. */
function describeSettings(example: DecisionExampleWithBase, option: string): EngineSettingsInput {
  const extra = example.settings ?? {};
  return {
    ...extra,
    policy: 'divinum-officium',
    overrides: { ...extra.overrides, [example.decisionId]: option },
  };
}

/** Vrai si les issues décrites des options diffèrent. */
function doOutcomesDisagree(outcomes: Readonly<Record<string, string>>): boolean {
  return new Set(Object.values(outcomes)).size > 1;
}

describe(`exemples des décisions (base publique ; DO lu dans l'oracle le ${MEASURED_ON})`, () => {
  test('chaque exemple donne une valeur par option du registre, et la trace de chaque option', () => {
    for (const example of EXAMPLES) {
      const options = Object.keys(getRubricDecision(example.decisionId).options).sort();
      expect(Object.keys(example.outcomes).sort(), example.decisionId).toEqual(options);
      for (const values of Object.values(example.values)) {
        expect(Object.keys(values).sort(), example.decisionId).toEqual(options);
      }
    }
  });

  test.each(EXAMPLES.map((example) => [example.decisionId, example.date, example] as const))(
    '%s, %s : chaque option donne sa valeur ; la trace dit l’option et ses issues',
    (decisionId, date, example) => {
      for (const option of Object.keys(example.outcomes)) {
        const { values, decisions } = observeDay(date, describeSettings(example, option));
        for (const [observation, expected] of Object.entries(example.values)) {
          expect(values[observation as Observation], `${option}, ${observation}`).toEqual(expected[option]);
        }
        const traces = decisions.filter((decision) => decision.decisionId === decisionId);
        expect(traces.length, option).toBeGreaterThan(0);
        for (const trace of traces) expect(trace.option, option).toBe(option);
        expect(
          traces.some(
            (trace) =>
              JSON.stringify(trace.outcomes) === JSON.stringify(example.outcomes) &&
              trace.optionsDisagree === doOutcomesDisagree(example.outcomes),
          ),
          `${option} : issues ${JSON.stringify(traces.map((trace) => trace.outcomes))}`,
        ).toBe(true);
      }
    },
    30_000,
  );
});

describe('lordsFeastsList (désaccord sans jour)', () => {
  // Consultée seulement quand la marque « Festum Domini » de la messe diffère de celle de l'office, au
  // retrait b2 (fête du Seigneur un dimanche) : jamais en 2020-2050, ni de 1583 à 4099 (mesure du lot
  // P15, politique de fidélité, office et messe). Aucun exemple d'un vrai jour ; tests sans base :
  // packages/liturgy-engine/test/rubric-decisions/lordsFeastsList.test.ts.
  test('2020-2050 : jamais consultée, sous ses deux options, à l’office ni à la messe', () => {
    const consulted: string[] = [];
    for (const option of ['do', 'single-list']) {
      const settings = parseEngineSettings({
        policy: 'divinum-officium',
        overrides: { lordsFeastsList: option },
      });
      for (let year = 2020; year <= 2050; year += 1) {
        for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
          const date = convertDayOfYearToDate(year, dayOfYear);
          for (const domain of ['horas', 'missa'] as const) {
            const context = { settings, recorder: createExplanationRecorder() };
            computeDayInDomain(date, domain, data, context);
            const ids = listAppliedDecisions(context.recorder).map((decision) => decision.decisionId);
            if (ids.includes('lordsFeastsList')) consulted.push(`${option} ${domain} ${year}-${dayOfYear}`);
          }
        }
      }
    }
    expect(consulted).toEqual([]);
  }, 120_000);
});
