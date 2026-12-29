// Lignes de l'Ordo dites ce jour-là, d'après missa/propers.pl de Divinum Officium (`specials` l. 21-113,
// `translate_label` l. 145-154, `AgnusHook` l. 1194-1202) et missa/ordo.pl (`resolve_refs` l. 92-100,
// `getordinarium` l. 284-305) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Script de la messe (`docs/messe.md`, « Ordinaire de la messe ») : `Ordo/Ordo` lu ligne à ligne, crochets
 * et règles appliqués, appels « & » et « $ » pas encore développés. C'est ce que `specials` rend à DO.
 *
 * L'Ordo est un `__preamble` : il se lit brut. Lui appliquer `processConditionalLines` ôterait des lignes du
 * canon, prises pour des conditions (« (Tunc, detecto Calice, dicit:) »).
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import { decideWithTrace } from '../../calendar/calendar-decisions.ts';
import {
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
  type ExplanationRecorder,
} from '../../explanation/explanation-step.ts';
import type { EngineSettings } from '../../settings.ts';
import { describeMissingTarget } from '../../text/kept-references.ts';
import { openOfficeFile, readOfficeSection, readSection } from '../../text/text-resolution.ts';
import type { MassExplanation, MassPlan } from '../mass-plan.ts';
import {
  createOrdinaryContext,
  describeWholeSources,
  isolateSources,
  replaceCanonNames,
  type OrdinaryContext,
} from './ordinary-context.ts';
import { evaluateHook, isHookLine } from './ordinary-hooks.ts';
import { createOmission, createRuleOmission, recordOmission } from './ordinary-omissions.ts';
import type { MassOmission, MassTextNature, PieceSource } from './ordinary-types.ts';

/** Fichier et section de l'Ordo. */
export const ORDO_SOURCE = {
  domain: 'missa',
  file: 'Ordo/Ordo',
  section: '__preamble',
  variantCondition: '',
} as const;

/** Une ligne du script. `ordoLine` : ligne de l'Ordo, comptée depuis 1. */
export type OrdinaryScriptLine = { readonly ordoLine: number } & (
  | {
      readonly kind: 'text';
      /** Texte de la base ; plusieurs lignes pour le [Communicantes] du formulaire. */
      readonly text: string;
      readonly nature: MassTextNature;
      /** `&communicantes` si le texte vient du formulaire, sinon `null`. */
      readonly token: string | null;
      readonly sources: readonly PieceSource[];
    }
  /** Appel à développer (« &collect »), points ôtés. */
  | { readonly kind: 'call'; readonly token: string }
  /** Titre « # » : « Incipit », ou « Allelúja. » pour le graduel du temps pascal. */
  | { readonly kind: 'title'; readonly title: string }
  /** Omission ; `hook` : fonction du crochet (`Introibo`), ou `null` (règle, forme). */
  | { readonly kind: 'omission'; readonly omission: MassOmission; readonly hook: string | null }
  | { readonly kind: 'blank' }
);

/** Script d'une messe, avec ses étapes et ses décisions. */
export type OrdinaryScript = {
  /** Vide pour une messe « Full text ». */
  readonly lines: readonly OrdinaryScriptLine[];
  readonly explanation: MassExplanation;
};

type ScriptState = {
  readonly ordo: readonly string[];
  readonly context: OrdinaryContext;
  readonly lines: OrdinaryScriptLine[];
};

const TITLE_PATTERN = /^\s*#\s*(.*)/;

const isBlank = (line: string): boolean => /^\s*$/.test(line);

/** Première ligne, à partir de `from`, qui convient ; à défaut, la fin de l'Ordo. */
function findLine(ordo: readonly string[], from: number, matches: (line: string) => boolean): number {
  let index = from;
  while (index < ordo.length && !matches(ordo[index]!)) index += 1;
  return index;
}

/**
 * Appel qu'une ligne porte seule (« &collect », « $Per Dominum. »), points et « ~ » de fin ôtés comme
 * `resolve_refs` ; `null` pour une autre ligne. Une entité HTML (« &#509; ») n'est pas un appel.
 * @param line Ligne.
 */
export function readCallToken(line: string): string | null {
  const token = /^\s*([$&].*?)\s*~?\s*$/u.exec(line)?.[1];
  if (token === undefined || /^&#?\w+;/u.test(token)) return null;
  return token.replace(/\./gu, '').trimEnd();
}

/** Règle « Communicantes » : la section du formulaire remplace l'Ordo jusqu'à la consécration (l. 43-48). */
function insertFormularyCommunicantes({ ordo, context, lines }: ScriptState, index: number): number {
  const reader = isolateSources(context.reader);
  const file = context.mass.file ?? '';
  const read = readOfficeSection(reader, openOfficeFile(reader, file), 'Communicantes');
  const text = read === null ? describeMissingTarget({ file, section: 'Communicantes' }) : read.trimEnd();
  lines.push({
    kind: 'text',
    ordoLine: index + 1,
    text: replaceCanonNames(text, context.reader.decisions.settings),
    nature: 'proper',
    token: '&communicantes',
    sources: describeWholeSources(reader.sources),
  });
  return findLine(ordo, index, (line) => line.includes('!!!'));
}

/** `AgnusHook` : règle « Ter miserere » (Jeudi saint), la dernière ligne rendue répète celle d'avant. */
function applyAgnusHook({ context, lines }: ScriptState): void {
  const previous = lines.at(-2);
  if (/ter miserere/i.test(context.rule) && previous !== undefined) lines[lines.length - 1] = previous;
}

/** Crochet « !* » : jamais rendu ; son paragraphe est gardé, ou sauté jusqu'à la ligne vide. */
function applyHook({ ordo, context, lines }: ScriptState, index: number): number {
  const { skips, omission, name } = evaluateHook(ordo[index]!, ordo[index + 1] ?? '', context);
  if (omission !== null) {
    recordOmission(context, omission);
    lines.push({ kind: 'omission', ordoLine: index + 1, omission, hook: name });
  }
  return skips ? findLine(ordo, index + 1, isBlank) : index + 1;
}

/**
 * Encensement d'avant l'introït, quand la règle « omit incipit » y saute : elle avale le crochet « !*S » qui
 * le réserve à la messe solennelle, et DO le montre à une messe basse. Décision `lowMassIncensation`,
 * consultée ces jours-là seulement.
 * @returns La ligne où la lecture reprend.
 */
function followSwallowedHook({ ordo, context }: ScriptState, titleIndex: number): number {
  if (!/^\s*#\s*Incensatio\s*$/.test(ordo[titleIndex] ?? '')) return titleIndex;
  const hook = ordo[titleIndex - 1]!;
  if (!isHookLine(hook) || !evaluateHook(hook, ordo[titleIndex]!, context).skips) return titleIndex;
  const { decisions } = context.reader;
  const describe = (isShown: boolean) => (isShown ? 'encensement montré' : 'encensement non montré');
  const outcomes = { do: () => true, 'solemn-mass-only': () => false };
  const { value, decision } = decideWithTrace('lowMassIncensation', outcomes, decisions, describe);
  const parameters = { mass: context.mass.massNumber, outcome: describe(value) };
  recordStep(decisions.recorder, 'mass.ordinary-incensation', parameters, decision);
  return value ? titleIndex : findLine(ordo, titleIndex, isBlank);
}

/** `translate_label` : « Allelúja. » pour le graduel, des semaines `Pasc1` à `Pasc5`. */
function translateTitle({ reader, week, mass }: OrdinaryContext, label: string): string {
  const isAlleluia =
    /Gradual/i.test(label) && /Pasc[1-5]/i.test(week) && !/Defunct|C9/i.test(mass.file ?? '');
  if (!isAlleluia) return label.trim();
  const target = { file: 'Psalterium/Common/Translate', section: 'Alleluia' };
  return (
    readSection(isolateSources(reader), target.file, target.section) ?? describeMissingTarget(target)
  ).trim();
}

/** Vrai si la règle omet cette partie : « omit incipit », sur une même ligne (`specials`, l. 90). */
function isOmittedByRule(rule: string, label: string): boolean {
  return new RegExp(`omit.*\\b${label}\\b`, 'i').test(rule);
}

/** Titre « # » : rendu, omis par la règle jusqu'au titre suivant, ou forme de la Passion. */
function applyTitle(state: ScriptState, index: number, label: string): number {
  const { ordo, context, lines } = state;
  const ordoLine = index + 1;
  if (isOmittedByRule(context.rule, label)) {
    const omission = createRuleOmission(label);
    recordOmission(context, omission);
    lines.push({ kind: 'omission', ordoLine, omission, hook: null });
    return followSwallowedHook(
      state,
      findLine(ordo, index + 1, (line) => TITLE_PATTERN.test(line)),
    );
  }
  lines.push({ kind: 'title', ordoLine, title: translateTitle(context, label) });
  if (!/^\s*Evangelium\s*$/.test(label) || !/^\s*Passio\s*$/m.test(context.rule)) return index + 1;
  // Rien de l'Ordo avant la Passion : le propre a son Munda cor, et le dialogue ne se dit pas (CR n. 472).
  const omission = createOmission('gospel-dialogue', 'passion-gospel', ['472']);
  recordOmission(context, omission);
  lines.push({ kind: 'omission', ordoLine, omission, hook: null });
  lines.push({ kind: 'call', ordoLine, token: '&evangelium' });
  return findLine(ordo, index + 1, isBlank);
}

/** Ligne vide, appel ou texte. */
function readPlainLine(line: string, ordoLine: number, settings: EngineSettings): OrdinaryScriptLine {
  if (isBlank(line)) return { kind: 'blank', ordoLine };
  const token = readCallToken(line);
  if (token !== null) return { kind: 'call', ordoLine, token };
  return {
    kind: 'text',
    ordoLine,
    text: replaceCanonNames(line, settings),
    nature: 'ordinary',
    token: null,
    sources: [{ ...ORDO_SOURCE, lines: [ordoLine, ordoLine] }],
  };
}

/** Traite la ligne `index` ; rend l'indice de la suivante à lire. */
function assembleLine(state: ScriptState, index: number): number {
  const { ordo, context, lines } = state;
  const line = ordo[index]!;
  if (line.includes('&communicantes') && context.rule.includes('Communicantes'))
    return insertFormularyCommunicantes(state, index);
  if (/^\s*!&AgnusHook\s*$/i.test(line)) {
    applyAgnusHook(state);
    return index + 1;
  }
  if (isHookLine(line)) return applyHook(state, index);
  const label = TITLE_PATTERN.exec(line)?.[1];
  if (label !== undefined) return applyTitle(state, index, label);
  lines.push(readPlainLine(line, index + 1, context.reader.decisions.settings));
  return index + 1;
}

/**
 * Script d'une messe, dans le carnet de son contexte.
 * @param context Messe.
 * @param ordo Lignes de l'Ordo.
 */
export function assembleScript(
  context: OrdinaryContext,
  ordo: readonly string[],
): readonly OrdinaryScriptLine[] {
  if (context.mass.isFullText) return [];
  if (context.isSolemn) {
    const parameters = { mass: context.mass.massNumber };
    recordStep(context.reader.decisions.recorder, 'mass.ordinary-solemn-form', parameters);
  }
  const state: ScriptState = { ordo, context, lines: [] };
  let index = 0;
  while (index < ordo.length) index = assembleLine(state, index);
  return state.lines;
}

/**
 * Lignes brutes de l'Ordo.
 * @param texts Lecture des textes.
 * @throws Error si la base n'a pas l'Ordo : aucune messe ne peut alors se lire au fil.
 */
export function readOrdoLines(texts: TextLookup): readonly string[] {
  const { domain, file, section } = ORDO_SOURCE;
  const variant = texts.findVariants(domain, file, section, 'la')[0];
  if (variant === undefined) throw new Error(`Ordinaire de la messe absent de la base (${file}:${section}).`);
  return variant.text.split('\n');
}

/** Étapes et décisions d'un carnet. */
export function describeRecorder(recorder: ExplanationRecorder): MassExplanation {
  return { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) };
}

/**
 * Script de l'ordinaire d'une messe du plan : ce que DO tient avant l'affichage, sans les parties ajoutées.
 * Sert à la comparaison ; l'app prend `composeOrdinary`, qui part du même script.
 * @param plan Plan de la messe du jour (`planMass`).
 * @param massNumber Numéro de la messe (1 à 3).
 * @param data Instantané du calendrier (le même que pour le plan).
 * @param texts Lecture des textes de la base.
 * @param settings Politique et options imposées (les mêmes que pour le plan).
 * @throws RangeError si le plan n'a pas cette messe.
 * @throws Error si la base n'a pas l'Ordo.
 */
export function assembleOrdinaryScript(
  plan: MassPlan,
  massNumber: number,
  data: CalendarData,
  texts: TextLookup,
  settings: EngineSettings,
): OrdinaryScript {
  const context = createOrdinaryContext(plan, massNumber, data, texts, settings);
  const lines = assembleScript(context, readOrdoLines(texts));
  return { lines, explanation: describeRecorder(context.reader.decisions.recorder) };
}
