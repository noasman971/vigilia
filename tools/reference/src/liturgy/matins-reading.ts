/**
 * Matines telles que l'oracle des heures les donne (`content`), lues par le moteur (phase 5, lot L12) : clés `invitatory`,
 * `hymn`, `nocturns`, `absolutions` et `benedictions`. Leçons, répons et *Te Deum* : lot L13.
 *
 * L'invitatoire et l'hymne sont lus par la table que lit `composeHour` (`MATINS_PROVIDERS`) : un mauvais branchement se
 * voit. Les nocturnes viennent du plan (`selectMatinsNocturns`) ; leur script est jugé à part, par `compareHourScript`.
 */
import {
  selectMatinsNocturns,
  type MatinsNocturns,
} from '../../../../packages/liturgy-engine/src/office/matins/matins-plan.ts';
import {
  buildNocturnPsalmody,
  MATINS_PROVIDERS,
  type MatinsProvider,
} from '../../../../packages/liturgy-engine/src/office/matins/providers.ts';
import type { MatinsContext } from '../../../../packages/liturgy-engine/src/office/matins/matins-context.ts';
import type { HourScriptItem } from '../../../../packages/liturgy-engine/src/office/hour-provider.ts';
import { omitsSection, readOfficeText, type HourAbsence, type OfficeText } from '@vigilia/liturgy-engine';
import type { OracleHourContent } from './hours-line.ts';

/** Clés de `content` que ce lot rend. */
export const MATINS_PARTS = ['invitatory', 'hymn', 'nocturns', 'absolutions', 'benedictions'] as const;

/** Clé que ce lot rend. */
export type MatinsPart = (typeof MATINS_PARTS)[number];

/** Textes de Matines, sous leur clé, dans la forme de l'oracle. */
export type MatinsContent = Pick<OracleHourContent, MatinsPart>;

const NOTHING: MatinsContent = {
  invitatory: null,
  hymn: null,
  nocturns: [],
  absolutions: [],
  benedictions: [],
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
function readPart(context: MatinsContext, title: string, provide: MatinsProvider): string | null {
  if (omitsSection(context.rules.office, title, 'matins')) return null;
  return provide(context)
    .parts.flatMap(({ blocks }) => blocks.map(({ items }) => describeItems(items)))
    .join('\n');
}

/** Nocturnes, et de quoi introduire leurs leçons. Une section qui manque se lit dans le premier. */
function readNocturns(found: MatinsNocturns | HourAbsence): Omit<MatinsContent, 'invitatory' | 'hymn'> {
  if ('kind' in found) {
    const psalmody = describeAbsence(found);
    return { nocturns: [{ psalmody, versicle: null }], absolutions: [], benedictions: [] };
  }
  const blessings = found.nocturns.flatMap((nocturn) => nocturn.blessings ?? []);
  return {
    nocturns: found.nocturns.map((nocturn) => ({
      psalmody: describeItems(buildNocturnPsalmody(nocturn)),
      versicle: describeText(nocturn.versicle),
    })),
    absolutions: blessings.map(({ absolution }) => describeText(absolution)),
    benedictions: blessings.flatMap((nocturn) => nocturn.blessings.map(describeText)),
  };
}

/**
 * Textes de Matines, avant `normalizeHourText`.
 * @param context Contexte de l'heure (un `HourContext` convient).
 */
export function readMatinsContent(context: MatinsContext): MatinsContent {
  if (readOfficeText(context.texts, context.texts.winner, 'Special Matutinum') !== null) return NOTHING;
  const { Invitatorium: provideInvitatory, Hymnus: provideHymn } = MATINS_PROVIDERS.matins;
  return {
    invitatory: readPart(context, 'Invitatorium', provideInvitatory),
    hymn: readPart(context, 'Hymnus', provideHymn),
    ...readNocturns(selectMatinsNocturns(context)),
  };
}
