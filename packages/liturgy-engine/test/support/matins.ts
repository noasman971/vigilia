// Matines sans base (phase 5, lot L12) : un psautier de remplissage, et les Matines d'un jour simple, à compléter. Les
// numéros de psaumes sont des nombres : « 213 », le 3e psaume du Ier nocturne du mardi. Aucun texte liturgique.
import type { HourAbsence, NocturnPsalmody, PsalmAntiphon } from '../../src/office/office-types.ts';
import { computeMatinsLesson } from '../../src/office/matins/lessons.ts';
import type { MatinsContext } from '../../src/office/matins/matins-context.ts';
import type { OfficeText } from '../../src/office/texts/office-texts.ts';
import type { TestHeader } from './calendar-data.ts';
import { listExplanationProblems } from './matins-explanation.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { readOfficeRule } from '../../src/office/office-rule.ts';
import { createTestMinorHour, type TestMinorHour } from './minor-hours.ts';
import { officeSections } from './office-texts.ts';

const THREE = [1, 2, 3];

/** Verset de remplissage : « V. Versus Adv 2. », « R. Responsum. ». */
export const buildTestVersicle = (name: string): string => `V. Versus ${name}.\nR. Responsum.`;

/**
 * Liste de trois nocturnes, comme `[Ant Matutinum]` : trois psaumes, puis un verset.
 * @param name Nom mis dans chaque antienne et chaque verset.
 * @param firstNumber Chiffre des centaines des psaumes.
 */
export const buildTestList = (name: string, firstNumber: number | string): string =>
  THREE.map((nocturn) =>
    [
      ...THREE.map((psalm) => `${name} ${nocturn}${psalm} * ficta.;;${firstNumber}${nocturn}${psalm}`),
      buildTestVersicle(`${name} ${nocturn}`),
    ].join('\n'),
  ).join('\n');

const buildSections = <Value>(names: readonly Value[], build: (name: Value) => readonly [string, string]) =>
  Object.fromEntries(names.map(build));

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const SEASONS_WITH_VERSICLES = ['Adv', 'Quad', 'Quad5', 'Nat', 'Epi', 'Pasch'];

/** Tableaux de Matines. */
export const TEST_MATINS_PSALTER: readonly TestHeader[] = [
  ...officeSections('Psalterium/Psalmi/Psalmi matutinum', {
    ...buildSections(WEEKDAYS, (day) => [`Day${day}`, buildTestList(`Dies${day}`, day)]),
    Day31: buildTestList('Alter', 3),
    'Adv 0 Ant Matutinum': buildTestList('Adventus', 0),
    Pasch0: 'Angelus * fictus.\nAlia.\nAlia.',
    'Nat24 Versum': buildTestVersicle('Nat24'),
    ...buildSections(
      SEASONS_WITH_VERSICLES.flatMap((season) => THREE.map((nocturn) => `${season} ${nocturn}`)),
      (name) => [`${name} Versum`, buildTestVersicle(name)],
    ),
  }),
  ...officeSections(
    'Tempora/Pasc5-4',
    buildSections(THREE, (nocturn) => [`Nocturn ${nocturn} Versum`, buildTestVersicle(`Asc ${nocturn}`)]),
  ),
  ...officeSections('Psalterium/Special/Matutinum Special', {
    Invit: [...WEEKDAYS, 7].map((day) => `Feria ${day} = Invitatio ${day}, * ficta.`).join('\n'),
    'Invit Adv': 'Invitatio Adv, * ficta.',
    'Invit Quad5': 'Invitatio Quad5, * ficta.',
    'Invit Pasch': 'Invitatio Pasch, * ficta.',
    ...buildSections(WEEKDAYS, (day) => [`Day${day} Hymnus`, `Hymnus fictus ${day}.\nAmen.`]),
    'Day0 Hymnus1': 'Hymnus hiemis.\nAmen.',
    'Hymnus Adv': 'Hymnus adventus.\n_\nAltera stropha.\n_\n* Tertia stropha.\nAmen.',
  }),
  // Psaume 94 réduit : chaque signe de coupe, chaque sorte de reprise.
  ...officeSections('Psalterium/Invitatorium', {
    __preamble: [
      '$ant',
      '$ant',
      'v. Primum initium + venite fictum: * finis primi.',
      '$ant',
      'v. Quartum = initium ^ hodie * fictum.',
      '$ant2',
      '&Gloria',
      '$ant2',
      '$ant',
    ].join('\n'),
  }),
  ...officeSections('Psalterium/Benedictions', {
    Absolutiones: 'Absolutio 1.\nAbsolutio 2.\nAbsolutio 3.',
    'Nocturn 1': 'Prima 1.\nPrima 2.\nPrima 3.',
    'Nocturn 2': 'Secunda 1.\nSecunda 2.\nSecunda 3.',
    'Nocturn 3': [
      ...['Tertia 1.', 'Tertia 2.', 'Tertia 3.'],
      ...['Sanctus.', 'Sancti.', 'Sancta.', 'Sanctæ.', 'Virgo.', 'Abbas.'],
    ].join('\n'),
    'Nocturn 3 12-25': 'Nativitas 1.\nNativitas 2.\nNativitas 3.',
    Evangelica: 'Evangelica prima.\nAlia.',
    Evangelica9: 'Evangelica nona.\nAlia.',
  }),
  ...officeSections('Commune/C10', {
    Benedictio: 'Absolutio Virginis.\nVirgo 1.\nVirgo 2.\nVirgo 3.',
  }),
  ...officeSections('Psalterium/Common/Prayers', { 'Jube domne': 'V. Jube fictum.' }),
  ...officeSections('Psalterium/Common/Translate', {
    'Ad Nocturnum': 'Ad Nocturnum',
    Nocturn: 'Nocturnus',
  }),
];

/** Matines d'un jour de test : ce qui change du mardi 7 juillet 2026, une fête de IIIe classe. */
export type TestMatins = Omit<TestMinorHour, 'hour'> & {
  /** [Rule] du commun, « ex » ou « vide » : la leçon du mois, le samedi de la Vierge. */
  readonly communeRule?: string;
};

/**
 * Contexte de Matines.
 * @param input Ce qui change du jour simple.
 */
export function createTestMatins({ communeRule, ...input }: TestMatins = {}): MatinsContext {
  const context = createTestMinorHour({ psalter: TEST_MATINS_PSALTER, ...input, hour: 'matins' });
  const commune = communeRule === undefined ? null : readOfficeRule(parseRuleLines(communeRule));
  return { ...context, rules: { ...context.rules, commune } };
}

/** Texte trouvé, sans son dernier saut de ligne, ou « <section> » s'il manque. */
export const showText = (found: OfficeText | HourAbsence): string =>
  'kind' in found ? `<${found.section}>` : found.text.trimEnd();

const showAntiphon = (antiphon: PsalmAntiphon): string | null => {
  if (antiphon.kind === 'none') return null;
  return antiphon.kind === 'said' ? antiphon.text : `<${antiphon.section}>`;
};

/** Nocturnes : par antienne, ses psaumes ; puis la première ligne du verset. */
export const showNocturns = (nocturns: readonly NocturnPsalmody[]) =>
  nocturns.map(({ assignments, versicle }) => ({
    psalms: assignments.map(({ antiphon, psalms }) => [
      showAntiphon(antiphon),
      ...psalms.map(({ number }) => number),
    ]),
    versicle: showText(versicle).split('\n')[0],
  }));

/** Répons de remplissage, sans « Glória Patri » : le premier vers, la reprise, le verset, la reprise. */
export const buildTestResponsory = (name: string): string =>
  [`R. ${name} primum`, `* ${name} finis.`, `V. ${name} versus.`, `R. ${name} finis.`].join('\n');

/**
 * Leçons et répons d'un fichier : « Propria lectio 1. », « R. Propria 1 primum »…
 * @param file Fichier.
 * @param name Nom mis dans chaque texte.
 * @param lessons Rangs des leçons.
 * @param responsories Rangs des répons ; les mêmes par défaut.
 */
export const buildTestLessons = (
  file: string,
  name: string,
  lessons: readonly number[],
  responsories: readonly number[] = lessons,
): readonly TestHeader[] =>
  officeSections(file, {
    ...buildSections(lessons, (lesson) => [`Lectio${lesson}`, `${name} lectio ${lesson}.`]),
    ...buildSections(responsories, (lesson) => [
      `Responsory${lesson}`,
      buildTestResponsory(`${name} ${lesson}`),
    ]),
  });

/** Répons, sa première ligne seulement, et le nombre de ses « Glória Patri ». */
const showResponsory = (found: OfficeText | HourAbsence): string => {
  const text = showText(found);
  const mark = '+'.repeat(text.split('&Gloria1').length - 1);
  return `${text.split('\n')[0]!.replace(/^R\. | primum.*$/gu, '')}${mark}`;
};

/**
 * Leçons en bref, une ligne chacune : son texte, la suite qui manque (« <Lectio3> »), puis son répons (« + » : avec « Glória
 * Patri ») ou « Te Deum ». Refuse une
 * leçon dont l'explication dit autre chose que ce qui est lu (`listExplanationProblems`).
 * @param context Contexte de l'heure.
 * @param count Nombre de leçons.
 */
export const showLessons = (context: MatinsContext, count: 3 | 9 = 3): readonly string[] =>
  Array.from({ length: count }, (_, index) => {
    const problems = listExplanationProblems(context, index + 1);
    if (problems.length > 0) throw new Error(problems.join('\n'));
    const { lesson, missing, responsory, hasTeDeum } = computeMatinsLesson(context, index + 1);
    const said = showText(lesson).replace('\n$Tu autem', '').replaceAll('\n\n', ' & ').replaceAll('\n', ' ');
    const rest = missing === null ? '' : ` & ${showText(missing)}`;
    return `${said}${rest} / ${responsory === null ? (hasTeDeum ? 'Te Deum' : '?') : showResponsory(responsory)}`;
  });
