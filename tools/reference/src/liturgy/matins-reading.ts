/**
 * Matines telles que l'oracle des heures les donne (`content`), lues par le moteur (phase 5) : clés `invitatory`,
 * `hymn`, `nocturns`, `absolutions` et `benedictions` (lot L12) ; `lessons`, `responsories` et `teDeum` (lot L13), que
 * l'oracle note ensemble, leçon par leçon.
 *
 * L'invitatoire et l'hymne sont lus par la table que lit `composeHour` (`HOUR_PROVIDERS`) : un mauvais branchement se
 * voit. Les nocturnes viennent du plan (`selectMatinsNocturns`) ; leur script est jugé à part, par `compareHourScript`.
 */
import {
  selectMatinsNocturns,
  type MatinsNocturns,
} from '../../../../packages/liturgy-engine/src/office/matins/matins-plan.ts';
import { computeMatinsLesson } from '../../../../packages/liturgy-engine/src/office/matins/lessons.ts';
import { buildNocturnPsalmody } from '../../../../packages/liturgy-engine/src/office/matins/providers.ts';
import {
  HOUR_PROVIDERS,
  omitsSection,
  readOfficeText,
  type HourAbsence,
  type HourContext,
  type HourScriptItem,
  type OfficeText,
} from '@vigilia/liturgy-engine';
import type { OracleHourContent } from './hours-line.ts';

/** Parties de `content` que Matines rendent. */
export const MATINS_PARTS = [
  'invitatory',
  'hymn',
  'nocturns',
  'absolutions',
  'benedictions',
  'lessons',
] as const;

/** Partie que Matines rendent. */
export type MatinsPart = (typeof MATINS_PARTS)[number];

/** Textes de Matines, sous leur clé, dans la forme de l'oracle. */
export type MatinsContent = Pick<OracleHourContent, MatinsPart>;

const NOTHING: MatinsContent = {
  invitatory: null,
  hymn: null,
  nocturns: [],
  absolutions: [],
  benedictions: [],
  lessons: [],
};

/** Une absence s'écrit dans le texte comparé : elle ne peut pas passer pour une partie qui ne se dit pas. */
const describeAbsence = ({ file, section }: HourAbsence): string => `<absence : ${file} [${section}]>`;

const describeText = (found: OfficeText | HourAbsence): string =>
  'kind' in found ? describeAbsence(found) : found.text;

function describeItem(item: HourScriptItem): string {
  if (item.kind === 'absence') return describeAbsence(item);
  if (item.kind === 'script') return item.text.trimEnd();
  return item.kind === 'call' ? item.token : `<omission : ${item.reason}>`;
}

const describeItems = (items: readonly HourScriptItem[]): string => items.map(describeItem).join('\n');

/** Texte d'une partie seule sous son titre, ou `null` si la [Rule] l'omet : `composeHour` ne l'appelle pas. */
function readPart(context: HourContext, title: 'Invitatorium' | 'Hymnus'): string | null {
  if (omitsSection(context.rules.office, title, 'matins')) return null;
  const provide = HOUR_PROVIDERS.matins?.[title];
  if (provide === undefined) throw new Error(`Titre sans fournisseur : « ${title} » (matins).`);
  return provide(context, { title, progress: { hasPreces: false, hasLitany: false } })
    .parts.flatMap(({ blocks }) => blocks.map(({ items }) => describeItems(items)))
    .join('\n');
}

/** Une leçon : son texte et son répons avant « N. », le titre et les initiales, comme l'oracle les note. */
function readLesson(context: HourContext, rank: number): MatinsContent['lessons'][number] {
  const { number, lesson, responsory, hasTeDeum } = computeMatinsLesson(context, rank);
  const said = responsory === null ? null : describeText(responsory);
  return { number, lesson: describeText(lesson), responsory: said, hasTeDeum };
}

/** Nocturnes, de quoi introduire leurs leçons, et ces leçons. Une section qui manque se lit dans le premier. */
function readNocturns(
  context: HourContext,
  found: MatinsNocturns | HourAbsence,
): Omit<MatinsContent, 'invitatory' | 'hymn'> {
  if ('kind' in found) {
    const psalmody = describeAbsence(found);
    return { nocturns: [{ psalmody, versicle: null }], absolutions: [], benedictions: [], lessons: [] };
  }
  const blessings = found.nocturns.flatMap((nocturn) => nocturn.blessings ?? []);
  return {
    nocturns: found.nocturns.map((nocturn) => ({
      psalmody: describeItems(buildNocturnPsalmody(nocturn)),
      versicle: describeText(nocturn.versicle),
    })),
    absolutions: blessings.map(({ absolution }) => describeText(absolution)),
    benedictions: blessings.flatMap((nocturn) => nocturn.blessings.map(describeText)),
    lessons: found.nocturns.flatMap(({ lessons }) => lessons.map((lesson) => readLesson(context, lesson))),
  };
}

/**
 * Textes de Matines, avant `normalizeHourText`.
 * @param context Contexte de l'heure.
 */
export function readMatinsContent(context: HourContext): MatinsContent {
  if (readOfficeText(context.texts, context.texts.winner, 'Special Matutinum') !== null) return NOTHING;
  return {
    invitatory: readPart(context, 'Invitatorium'),
    hymn: readPart(context, 'Hymnus'),
    ...readNocturns(context, selectMatinsNocturns(context)),
  };
}
