// Contexte d'une heure pour les tests sans base (phase 5, lot L8) : une fête simple, à compléter, et des gabarits
// réduits. Les titres, les appels et les noms de sections sont ceux de Divinum Officium ; les textes sont de remplissage.
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { createHourContext } from '../../src/office/hour-context.ts';
import type { HourContext, HourOffice } from '../../src/office/office-types.ts';
import { createTestOfficeTexts, officeSections, TEST_OFFICE_FILE } from './office-texts.ts';
import { createDecisionContext, type TestHeader } from './calendar-data.ts';
import { TEST_PRAYERS } from './office-prayers.ts';

const template = (hour: string, lines: readonly string[]): TestHeader => ({
  domain: 'horas',
  file: `Ordinarium/${hour}`,
  section: '__preamble',
  text: lines.join('\n'),
});

/** Gabarits réduits à ce que l'assemblage distingue. */
export const TEST_TEMPLATES: readonly TestHeader[] = [
  template('Matutinum', [
    ...['', '#Incipit', '$Domine labia ', '', '#Invitatorium', '', '#Hymnus', ''],
    ...['#Psalmi cum lectionibus', '', '$rubrica Matutinum', '', '#Oratio', '', '#Conclusio', '&Gloria'],
  ]),
  template('Laudes', [
    ...['', '#Incipit', '&Alleluia', '', '#Psalmi', '', '#Capitulum Hymnus Versus', ''],
    ...[
      '#Canticum: Benedictus',
      '',
      '#Preces Feriales',
      '',
      '#Oratio',
      '',
      '#Conclusio',
      '&Dominus_vobiscum',
      '',
    ],
  ]),
  template('Prima', [
    ...['', '#Incipit', '&Alleluia', '', '#Hymnus', '', '#Capitulum Responsorium Versus', '', '#Oratio'],
    ...[
      '&Dominus_vobiscum',
      '$oratio_Domine',
      '',
      '#Martyrologium',
      '',
      '#De Officio Capituli',
      '&Gloria',
      '',
    ],
    ...['#Lectio brevis', '', '#Conclusio', '$Benedicite', ''],
  ]),
  template('Vespera', ['#Psalmi', '', '#Capitulum Hymnus Versus', '', '#Conclusio', '&Dominus_vobiscum', '']),
  template('Completorium', [
    ...[
      '#Incipit',
      '$Benedicite',
      '',
      '#Lectio brevis',
      '',
      '$Benedicite',
      '',
      '&Alleluia',
      '',
      '#Psalmi',
      '',
    ],
    ...['#Capitulum Responsorium Versus', '', '#Oratio', '$oratio_Visita', '', '#Conclusio', '&Gloria', ''],
    ...['#Antiphona finalis', ''],
  ]),
];

/** Étiquettes que la base écrit autrement que le gabarit. */
export const TEST_LABELS: readonly TestHeader[] = officeSections('Psalterium/Common/Translate', {
  '#Oratio': '#Oratio',
  'Versus in loco': 'Versus (In loco Capituli)',
  'Antiphona finalis BMV': 'Antiphona finalis B.M.V.',
});

/** Ce qui change d'une heure de test à l'autre. */
export type TestHour = {
  readonly office?: Partial<Omit<HourOffice, 'date' | 'ruleLines' | 'kind'>>;
  readonly date?: string;
  readonly rule?: readonly string[];
  readonly commemorationRule?: readonly string[];
  readonly scriptureRule?: readonly string[];
  /** Sections du fichier de l'office. */
  readonly sections?: Readonly<Record<string, string>>;
  /** Autres textes, en plus des gabarits, des étiquettes et des prières. */
  readonly texts?: readonly TestHeader[];
  readonly commune?: string;
  readonly isPriest?: boolean;
  /** Options imposées, sous la politique de fidélité. */
  readonly overrides?: HourContext['settings']['overrides'];
};

const DEFAULT_OFFICE = {
  kind: 'day',
  dayOfWeek: 2,
  hour: 'lauds',
  side: 2,
  file: TEST_OFFICE_FILE,
  origin: 'sanctoral',
  rank: 3,
  week: 'Pent06',
  monthWeek: null,
  laudsScheme: 1,
  season: { season: 'time-after-pentecost', period: 'time-after-pentecost' },
  color: { color: 'white', permittedColor: null, ruleId: 'color.do-title', parts: [] },
  concurrent: null,
  commemorations: [],
  scriptureFile: null,
  explanation: { steps: [], decisions: [] },
} as const;

const readRule = (lines: readonly string[] | undefined) =>
  lines === undefined ? null : parseRuleLines(lines.join('\n'));

/**
 * Contexte d'une heure ; sans rien dire, Laudes d'une fête le mardi 7 juillet 2026.
 * @param given Ce qui change.
 */
export function createTestHourContext(given: TestHour = {}): HourContext {
  const date = parseCivilDate(given.date ?? '2026-07-07');
  const commune = given.commune === undefined ? null : { type: 'ex', name: given.commune };
  const office = {
    ...DEFAULT_OFFICE,
    officeDate: date,
    ...given.office,
    date,
    commune,
    ruleLines: {
      office: parseRuleLines((given.rule ?? []).join('\n')),
      commune: null,
      exCommune: null,
      commemoration: readRule(given.commemorationRule),
      scripture: readRule(given.scriptureRule),
    },
  } as unknown as HourOffice;
  const { hour, side, week, monthWeek, file, dayOfWeek } = office;
  const headers = [
    ...TEST_TEMPLATES,
    ...TEST_LABELS,
    ...TEST_PRAYERS,
    ...officeSections(file, given.sections ?? {}),
    ...(given.texts ?? []),
  ];
  const communeFile = commune === null ? null : { type: commune.type, file: commune.name };
  const day = { date, hour, side, week, monthWeek, file, dayOfWeek, commune: communeFile };
  const decisions = createDecisionContext('divinum-officium', given.overrides);
  const texts = createTestOfficeTexts(headers, day, decisions);
  return createHourContext({ office, texts, isPriest: given.isPriest ?? false });
}
