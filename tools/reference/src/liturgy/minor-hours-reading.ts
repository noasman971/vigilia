/**
 * Petites heures et Complies telles que l'oracle des heures les donne (`content`), lues par le moteur (phase 5, lot L9).
 * Clés : `hymn`, `psalmody`, `chapter`, `shortResponsory`, `canticle`, `shortLesson` et `finalAntiphon` de Tierce, Sexte,
 * None et Complies ; `hymn` et `psalmody` de Prime.
 *
 * Les parties d'un gabarit sont lues par la table que lit `composeHour` (`HOUR_PROVIDERS`) : un mauvais branchement se
 * voit. Seules la leçon brève et le texte de l'antienne de la Sainte Vierge, que la table appelle par son nom, sont lus
 * par leur fonction.
 *
 * Ce que le répartiteur décide avant d'appeler une partie est refait ici, en trois lignes : une heure écrite en entier
 * (« Special ») n'appelle rien ; la [Rule] omet une partie, ou remplace le capitule par un verset. L'heure entière est
 * jugée par `whole-hours.ts` ; cette lecture-ci ne sert qu'aux textes de chaque partie.
 */
import {
  HOUR_PROVIDERS,
  omitsSection,
  readComplineLesson,
  readMarianAntiphon,
  readOfficeText,
  type HourAbsence,
  type HourContext,
  type HourPartKey,
  type HourScriptItem,
  type OfficeText,
  type ProvidedSectionTitle,
  type PsalterHour,
} from '@vigilia/liturgy-engine';
import type { HourTextPart } from './hours-line.ts';

/** Clés de `content` que ce lot rend. */
export const MINOR_HOUR_PARTS = [
  'hymn',
  'psalmody',
  'chapter',
  'shortResponsory',
  'canticle',
  'shortLesson',
  'finalAntiphon',
] as const satisfies readonly HourTextPart[];

/** Clé que ce lot rend. */
export type MinorHourPart = (typeof MINOR_HOUR_PARTS)[number];

/** Textes d'une heure, sous leur clé ; `null` si la partie ne se dit pas. */
export type MinorHourContent = Readonly<Record<MinorHourPart, string | null>>;

const NOTHING: MinorHourContent = {
  hymn: null,
  psalmody: null,
  chapter: null,
  shortResponsory: null,
  canticle: null,
  shortLesson: null,
  finalAntiphon: null,
};

/** Une absence s'écrit dans le texte comparé : elle ne peut pas passer pour une partie qui ne se dit pas. */
const describeAbsence = ({ file, section }: HourAbsence): string => `<absence : ${file} [${section}]>`;

const describeText = (found: OfficeText | HourAbsence): string =>
  'kind' in found ? describeAbsence(found) : found.text;

/** Une omission aussi s'écrit : une ligne qu'un fournisseur ne dit pas ne disparaît pas sans trace ; un appel reste. */
function describeItem(item: HourScriptItem): string {
  if (item.kind === 'absence') return describeAbsence(item);
  if (item.kind === 'call') return item.token;
  return item.kind === 'omission' ? `<omission : ${item.part}>` : item.text.trimEnd();
}

/**
 * Texte de quelques parties que rend un fournisseur, dans leur ordre. Il en faut au moins une : une partie qui manque
 * ne passe pas pour une partie qui ne se dit pas.
 */
function readParts(
  context: HourContext,
  hour: PsalterHour,
  title: ProvidedSectionTitle,
  keys: readonly HourPartKey[],
): string {
  const provide = HOUR_PROVIDERS[hour]?.[title];
  if (provide === undefined) throw new Error(`Titre sans fournisseur : « ${title} » (${hour}).`);
  const request = { title, progress: { hasPreces: false, hasLitany: false } };
  const parts = provide(context, request).parts.filter(({ key }) => keys.includes(key));
  if (parts.length === 0) throw new Error(`Partie absente de la table : ${keys.join(', ')}.`);
  return parts.flatMap(({ blocks }) => blocks.flatMap(({ items }) => items.map(describeItem))).join('\n');
}

/** Ligne « _ » qui sépare le capitule du répons : le script la met en tête du répons, l'oracle ne la garde pas. */
const LEADING_SEPARATOR = /^_\n/u;

/** Capitule et répons, ou rien si un verset les remplace ou si la règle les omet. */
function readChapterParts(
  context: HourContext,
  hour: PsalterHour,
): Pick<MinorHourContent, 'chapter' | 'shortResponsory'> {
  const { office: rule } = context.rules;
  const isReplaced = rule.chapterReplacement === 'all-hours';
  if (isReplaced || omitsSection(rule, 'Capitulum', hour)) return { chapter: null, shortResponsory: null };
  const read = (...keys: HourPartKey[]) => readParts(context, hour, 'Capitulum Responsorium Versus', keys);
  return {
    chapter: read('chapter'),
    shortResponsory: read('short-responsory', 'versicle').replace(LEADING_SEPARATOR, ''),
  };
}

const readComplineParts = (
  context: HourContext,
): Pick<MinorHourContent, 'canticle' | 'shortLesson' | 'finalAntiphon'> => ({
  canticle: readParts(context, 'compline', 'Canticum: Nunc dimittis', ['gospel-canticle']),
  shortLesson: describeText(readComplineLesson(context)),
  finalAntiphon: describeText(readMarianAntiphon(context)),
});

/** Section du gagnant qui remplace l'heure entière (`sp` l. 37-38) : « Special Completorium ». */
const SPECIAL_SECTIONS: Readonly<Record<PsalterHour, string>> = {
  prime: 'Special Prima',
  terce: 'Special Tertia',
  sext: 'Special Sexta',
  none: 'Special Nona',
  compline: 'Special Completorium',
};

/**
 * Textes d'une heure, dans la forme de l'oracle avant `normalizeHourText`.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMinorHourContent(context: HourContext, hour: PsalterHour): MinorHourContent {
  if (readOfficeText(context.texts, context.texts.winner, SPECIAL_SECTIONS[hour]) !== null) return NOTHING;
  const { office: rule } = context.rules;
  return {
    ...NOTHING,
    hymn: omitsSection(rule, 'Hymnus', hour) ? null : readParts(context, hour, 'Hymnus', ['hymn']),
    psalmody: readParts(context, hour, 'Psalmi', ['psalmody']),
    ...(hour === 'prime' ? {} : readChapterParts(context, hour)),
    ...(hour === 'compline' ? readComplineParts(context) : {}),
  };
}
