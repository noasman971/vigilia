// Crochets de l'Ordo, d'après missa/propers.pl de Divinum Officium (`specials` l. 64-83 ; `Introibo`
// l. 917-920, `GloriaM` l. 977-981, `Credo` l. 983-1021, `CheckQuiDixisti`, `CheckPax`, `CheckBlessing`,
// `CheckUltimaEv` l. 1207-1215, `placeattibi` l. 1263-1266) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Crochets « !* » de l'Ordo (`docs/messe.md`, « Ordinaire de la messe ») : une ligne qui garde le
 * paragraphe qui la suit, ou le saute jusqu'à la ligne vide.
 *
 * - `!*&Nom` : fonction (psaume 42, Gloria, Credo, paix, bénédiction, dernier Évangile) ;
 * - `!*S` messe solennelle, `!*R` messe lue, `!*D` défunts, `!*nD` sauf défunts, et leurs mélanges
 *   (`!*SnD`, `!*RnD`).
 *
 * Gloria, Credo et dernier Évangile suivent le plan de la messe, qui a déjà leurs règles.
 */
import type { OrdinaryContext } from './ordinary-context.ts';
import { createOmission } from './ordinary-omissions.ts';
import type { MassOmission, OmittedItem } from './ordinary-types.ts';

/** Ce que fait un crochet : il saute son paragraphe ou non, et l'omission à noter (ou `null`). */
export type HookOutcome = {
  readonly skips: boolean;
  readonly omission: MassOmission | null;
  /** Fonction du crochet (`Introibo`), ou `null` : crochet de forme (`!*S`). */
  readonly name: string | null;
};

/** Paragraphe omis aux défunts, ou par une ligne « no … » de la règle. */
function omitByRequiemOrRule(
  context: OrdinaryContext,
  item: OmittedItem,
  pattern: RegExp,
  codeNumbers: readonly string[] = [],
): MassOmission | null {
  if (context.mass.isRequiem) return createOmission(item, 'requiem', codeNumbers);
  return pattern.test(context.rule) ? createOmission(item, 'rule', codeNumbers) : null;
}

/** Psaume 42 : omis aux défunts (CR n. 425b) et au temps de la Passion (n. 425a). */
function checkPsalm42(context: OrdinaryContext): MassOmission | null {
  if (context.mass.isRequiem) return createOmission('psalm-42', 'requiem', ['425b']);
  return context.isPassiontide ? createOmission('psalm-42', 'passiontide', ['425a']) : null;
}

/** Baiser de paix : omis aux défunts, par « no Pax », et à toute messe basse. */
function checkKissOfPeace(context: OrdinaryContext): MassOmission | null {
  const omission = omitByRequiemOrRule(context, 'kiss-of-peace', /no Pax/i);
  if (omission !== null || context.isSolemn) return omission;
  return createOmission('kiss-of-peace', 'low-mass');
}

/** Partie entière que le plan omet. */
const omitPart = (isOmitted: boolean): MassOmission | null =>
  isOmitted ? createOmission('part', 'plan') : null;

/** Fonctions des crochets ; `null` : le paragraphe est gardé. `placeattibi` ne saute jamais (l. 1263). */
const HOOK_FUNCTIONS: ReadonlyMap<string, (context: OrdinaryContext) => MassOmission | null> = new Map([
  ['Introibo', checkPsalm42],
  ['GloriaM', (context) => omitPart(context.mass.gloria !== true)],
  ['Credo', (context) => omitPart(context.mass.credo !== true)],
  ['CheckQuiDixisti', (context) => omitByRequiemOrRule(context, 'prayer-for-peace', /no Qui Dixisti/i)],
  ['CheckPax', checkKissOfPeace],
  ['placeattibi', () => null],
  ['CheckBlessing', (context) => omitByRequiemOrRule(context, 'blessing', /no Benedictio/i, ['508'])],
  ['CheckUltimaEv', (context) => omitPart(context.mass.lastGospel === null)],
]);

/** Fonctions des crochets que le moteur connaît. */
export const ORDINARY_HOOK_NAMES: readonly string[] = [...HOOK_FUNCTIONS.keys()];

/** Vrai si un crochet de forme saute son paragraphe ; les quatre essais de DO, l'un après l'autre. */
function skipsByForm(line: string, { isSolemn, mass: { isRequiem } }: OrdinaryContext): boolean {
  if (/!\*[A-Z]*nD/.test(line) && isRequiem) return true;
  if (/!\*S/.test(line) && !isSolemn) return true;
  if (/!\*R/.test(line) && isSolemn) return true;
  return /!\*D/.test(line) && !isRequiem;
}

/**
 * Omission d'un paragraphe sauté pour sa forme : Gloria Patri du Lavabo aux défunts, prières de Léon XIII
 * à la messe solennelle. Les autres sauts choisissent une forme du même rite : rien n'est omis.
 */
function describeFormOmission(line: string, next: string): MassOmission | null {
  if (/!\*nD/.test(line) && next.trim() === '&Gloria') return createOmission('gloria-patri', 'requiem');
  if (/!\*R\s*$/.test(line) && /^\s*#/.test(next)) return createOmission('part', 'solemn-mass');
  return null;
}

/** Vrai si la ligne est un crochet « !* » (`specials`, l. 64). */
export const isHookLine = (line: string): boolean => /^\s*!\*/.test(line);

/**
 * Effet d'un crochet. Une fonction inconnue ne saute rien, comme chez DO.
 * @param line Ligne du crochet (« !*&Introibo »).
 * @param next Ligne qui la suit.
 * @param context Messe.
 */
export function evaluateHook(line: string, next: string, context: OrdinaryContext): HookOutcome {
  const name = /!\*&([a-z]+)(?:\s|$)/i.exec(line)?.[1] ?? null;
  const omission = name === null ? null : (HOOK_FUNCTIONS.get(name)?.(context) ?? null);
  if (omission !== null) return { skips: true, omission, name };
  const skips = skipsByForm(line, context);
  return { skips, omission: skips ? describeFormOmission(line, next) : null, name };
}
