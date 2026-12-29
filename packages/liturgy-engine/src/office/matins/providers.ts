// Fournisseurs de Matines, d'après horas/specmatins.pl (`nocturn` l. 205-234 ; `lectiones` l. 666-706) et
// horas/specials/psalmi.pl (`antetpsalm` l. 664-707) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Fournisseurs de Matines (lots L12 et L13) : `Invitatorium`, `Hymnus` et `Psalmi cum lectionibus`. Un paragraphe par
 * nocturne : psaumes, verset, « Pater noster », absolution, puis l'appel de chaque leçon après sa bénédiction
 * (`lessons.ts`). L'oraison est au lot L11. Règles : les fichiers voisins.
 */
import {
  createPart,
  type HourProviders,
  type HourScriptBlock,
  type HourScriptItem,
  type HourScriptText,
  type HourSectionContent,
} from '../hour-provider.ts';
import { readLabel } from '../hour-script-section.ts';
import { createScriptText, formatPsalmCall } from '../minor-hours/script-parts.ts';
import type { HourAbsence, NocturnPsalmody, PsalmAntiphon, PsalmAssignment } from '../office-types.ts';
import { OFFICE_PRAYERS_FILE } from '../prayers/prayer-texts.ts';
import { readFileText, type OfficeText } from '../texts/office-texts.ts';
import type { NocturnBlessings } from './blessings.ts';
import { selectInvitatory } from './invitatory.ts';
import { buildLessonCall } from './lessons.ts';
import type { MatinsContext } from './matins-context.ts';
import { selectMatinsHymn } from './matins-hymn.ts';
import { selectMatinsNocturns, type MatinsNocturn } from './matins-plan.ts';

/** Fournisseur de Matines : une part du contexte, et rien de la demande. */
export type MatinsProvider = (context: MatinsContext) => HourSectionContent;

/** Lignes vides que DO laisse après un psaume, une antienne reprise, un verset, une leçon. */
const GAP = '\n\n';

/** « Pater noster » dit en silence jusqu'à « Et ne nos », avant l'absolution. */
const PATER_BEFORE_ABSOLUTION = '$rubrica Pater secreto\n$Pater noster Et';
/** Le même, tout en silence, quand il n'y a pas d'absolution. */
const SILENT_PATER = '$Pater totum secreto';
const AMEN = '$Amen';

/** « Jube, Dómine, benedícere ». */
const BLESSING_REQUEST = 'Jube domne';

/** Lignes que le code de DO écrit : un appel n'a pas de source. */
const createCallLines = (text: string): HourScriptText => ({ kind: 'script', text, sources: [] });

/** Texte lu dans la base, entre ce qui le précède et ce qui le suit ; une absence reste telle quelle. */
function frameText(
  found: OfficeText | HourAbsence,
  before: string,
  after: string,
): HourScriptText | HourAbsence {
  const item = createScriptText(found, before);
  return item.kind === 'script' ? { ...item, text: `${item.text.trimEnd()}${after}` } : item;
}

/** Antienne : « Ant. … », ou sa reprise, sans l'astérisque de l'intonation. Ses parenthèses se disent. */
function buildAntiphon(antiphon: PsalmAntiphon, isRepeated: boolean): readonly HourScriptItem[] {
  if (antiphon.kind === 'none') return [];
  if (antiphon.kind === 'absence') return [antiphon];
  const text = isRepeated ? `${antiphon.text.replace('* ', '')}${GAP}` : antiphon.text;
  return [{ kind: 'script', text: `Ant. ${text}`, parentheses: 'said', sources: antiphon.sources }];
}

/** Psaumes entre leur antienne et sa reprise. */
function buildAssignment({ antiphon, psalms, psalmSources }: PsalmAssignment): readonly HourScriptItem[] {
  const calls = psalms.map((psalm, index): HourScriptText => {
    // Le « - » que DO met entre deux psaumes d'une même ligne ne sert pas : aucune ligne de Matines n'en a deux.
    const call = formatPsalmCall(psalm, true);
    const isFollowedByAntiphon = index === psalms.length - 1 && antiphon.kind !== 'none';
    return { kind: 'script', text: isFollowedByAntiphon ? call : `${call}${GAP}`, sources: psalmSources };
  });
  return [...buildAntiphon(antiphon, false), ...calls, ...buildAntiphon(antiphon, true)];
}

/**
 * Psaumes d'un nocturne sous leurs antiennes, sans son verset.
 * @param nocturn Nocturne.
 */
export const buildNocturnPsalmody = ({ assignments }: NocturnPsalmody): readonly HourScriptItem[] =>
  assignments.flatMap(buildAssignment);

/** « Pater noster », et l'absolution s'il y en a une. */
function buildAbsolution(blessings: NocturnBlessings | null): readonly HourScriptItem[] {
  if (blessings === null) return [createCallLines(`${SILENT_PATER}${GAP}`)];
  return [
    createCallLines(PATER_BEFORE_ABSOLUTION),
    frameText(blessings.absolution, 'Absolutio. ', ''),
    createCallLines(`${AMEN}${GAP}`),
  ];
}

/** « Jube, Dómine, benedícere », puis la bénédiction d'une leçon. */
function buildBlessing(
  { texts }: MatinsContext,
  blessing: OfficeText | HourAbsence,
): readonly HourScriptItem[] {
  const request: OfficeText | HourAbsence = readFileText(texts, OFFICE_PRAYERS_FILE, BLESSING_REQUEST) ?? {
    kind: 'absence',
    file: OFFICE_PRAYERS_FILE,
    section: BLESSING_REQUEST,
  };
  return [frameText(request, '', GAP), frameText(blessing, 'Benedictio. ', ''), createCallLines(AMEN)];
}

/** Leçons d'un nocturne, chacune après sa bénédiction. */
function buildLessons(
  context: MatinsContext,
  { blessings, lessons }: MatinsNocturn,
): readonly HourScriptItem[] {
  return lessons.flatMap((lesson, index) => {
    const blessing = blessings?.blessings[index];
    return [
      ...(blessing === undefined ? [] : buildBlessing(context, blessing)),
      buildLessonCall(context, lesson),
      createCallLines('\n'),
    ];
  });
}

/** Titre d'un nocturne, tel que la base l'écrit : « Ad Nocturnum », ou « Nocturnus II ». */
function readNocturnTitle({ texts }: MatinsContext, nocturn: number, isOnlyOne: boolean): string {
  return isOnlyOne
    ? readLabel(texts, 'Ad Nocturnum')
    : `${readLabel(texts, 'Nocturn')} ${'I'.repeat(nocturn)}`;
}

function buildNocturn(context: MatinsContext, nocturn: MatinsNocturn, isOnlyOne: boolean): HourScriptBlock {
  return {
    title: readNocturnTitle(context, nocturn.nocturn, isOnlyOne),
    items: [
      ...buildNocturnPsalmody(nocturn),
      frameText(nocturn.versicle, '', GAP),
      ...buildAbsolution(nocturn.blessings),
      ...buildLessons(context, nocturn),
    ],
  };
}

const provideInvitatory: MatinsProvider = (context) => ({
  parts: [createPart('invitatory', [createScriptText(selectInvitatory(context))])],
});

/** Hymne, après la ligne vide que DO garde à la place du capitule. */
const provideHymn: MatinsProvider = (context) => ({
  parts: [createPart('hymn', [createScriptText(selectMatinsHymn(context), '\n')])],
});

const provideNocturns: MatinsProvider = (context) => {
  const found = selectMatinsNocturns(context);
  if ('kind' in found) return { parts: [createPart('nocturns', [found])] };
  const { hasThreeNocturns, nocturns } = found;
  const blocks = nocturns.map((nocturn) => buildNocturn(context, nocturn, !hasThreeNocturns));
  return { parts: [{ key: 'nocturns', blocks, omission: null }] };
};

/** Table du lot, par titre du gabarit. */
export const MATINS_PROVIDERS = {
  matins: {
    Invitatorium: provideInvitatory,
    Hymnus: provideHymn,
    'Psalmi cum lectionibus': provideNocturns,
  },
} satisfies HourProviders;
