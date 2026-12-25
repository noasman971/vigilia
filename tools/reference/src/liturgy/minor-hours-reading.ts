/**
 * Petites heures et Complies telles que l'oracle des heures les donne (`content`), lues par le moteur (phase 5, lot L9).
 * Clés : `hymn`, `psalmody`, `chapter`, `shortResponsory`, `canticle`, `shortLesson` et `finalAntiphon` de Tierce, Sexte,
 * None et Complies ; `hymn` et `psalmody` de Prime.
 *
 * Ce que le répartiteur décide avant d'appeler une partie est refait ici, en trois lignes : une heure écrite en entier
 * (« Special ») n'appelle rien ; la [Rule] omet une partie, ou remplace le capitule par un verset. Quand `composeHour`
 * assemble ces heures, lire ses parties, et garder cette lecture pour ses seuls textes.
 */
import {
  readComplineChapter,
  readComplineLesson,
  readComplineResponsory,
  selectComplineCanticle,
} from '../../../../packages/liturgy-engine/src/office/compline/compline-texts.ts';
import { readMarianAntiphon } from '../../../../packages/liturgy-engine/src/office/compline/marian-antiphon.ts';
import type {
  MinorHourContext,
  PsalterHour,
} from '../../../../packages/liturgy-engine/src/office/minor-hours/minor-hour-context.ts';
import { selectMinorHourPsalmody } from '../../../../packages/liturgy-engine/src/office/minor-hours/minor-hour-psalmody.ts';
import {
  readMinorHourChapter,
  readMinorHourHymn,
  readMinorHourResponsory,
  type ResponsoryAndVersicle,
} from '../../../../packages/liturgy-engine/src/office/minor-hours/minor-hour-texts.ts';
import {
  buildPsalmodyScript,
  type ScriptItem,
} from '../../../../packages/liturgy-engine/src/office/minor-hours/script-parts.ts';
import { omitsSection, readOfficeText, type HourAbsence, type OfficeText } from '@vigilia/liturgy-engine';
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

const describeItems = (items: readonly ScriptItem[]): string =>
  items.map((item) => (item.kind === 'absence' ? describeAbsence(item) : item.text.trimEnd())).join('\n');

const describeResponsory = ({ responsory, versicle }: ResponsoryAndVersicle): string =>
  [...(responsory === null ? [] : [describeText(responsory), '_']), describeText(versicle)].join('\n');

function describePsalmody(context: MinorHourContext, hour: PsalterHour): string {
  const assignment = selectMinorHourPsalmody(context, hour);
  return describeItems('kind' in assignment ? [assignment] : buildPsalmodyScript(assignment));
}

/** Capitule et répons, ou rien si un verset les remplace ou si la règle les omet. */
function readChapterParts(
  context: MinorHourContext,
  hour: Exclude<PsalterHour, 'prime'>,
): Pick<MinorHourContent, 'chapter' | 'shortResponsory'> {
  const { office: rule } = context.rules;
  const isReplaced = rule.chapterReplacement === 'all-hours';
  if (isReplaced || omitsSection(rule, 'Capitulum', hour)) return { chapter: null, shortResponsory: null };
  if (hour === 'compline')
    return {
      chapter: describeText(readComplineChapter(context)),
      shortResponsory: describeResponsory(readComplineResponsory(context)),
    };
  return {
    chapter: describeText(readMinorHourChapter(context, hour)),
    shortResponsory: describeResponsory(readMinorHourResponsory(context, hour)),
  };
}

function readComplineParts(
  context: MinorHourContext,
): Pick<MinorHourContent, 'canticle' | 'shortLesson' | 'finalAntiphon'> {
  const canticle = selectComplineCanticle(context);
  return {
    canticle: describeItems(buildPsalmodyScript(canticle, canticle.closingAntiphon)),
    shortLesson: describeText(readComplineLesson(context)),
    finalAntiphon: describeText(readMarianAntiphon(context)),
  };
}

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
 * @param context Contexte de l'heure (un `HourContext` convient).
 * @param hour Heure.
 */
export function readMinorHourContent(context: MinorHourContext, hour: PsalterHour): MinorHourContent {
  if (readOfficeText(context.texts, context.texts.winner, SPECIAL_SECTIONS[hour]) !== null) return NOTHING;
  const { office: rule } = context.rules;
  return {
    ...NOTHING,
    hymn: omitsSection(rule, 'Hymnus', hour) ? null : describeText(readMinorHourHymn(context, hour)),
    psalmody: describePsalmody(context, hour),
    ...(hour === 'prime' ? {} : readChapterParts(context, hour)),
    ...(hour === 'compline' ? readComplineParts(context) : {}),
  };
}
