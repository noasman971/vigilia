// Préface de la messe, d'après missa/propers.pl de Divinum Officium (`prefatio`, l. 1088-1135) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Préface (lot P12 ; `docs/messe.md`, « Préface »). Port de `prefatio` : préface d'une mémoire si le jour
 * n'en a pas, puis le premier cas vrai d'une chaîne (`Prefatio1960=`, `Prefatio=` de la règle ou du
 * commun, Avent, Noël, Épiphanie, Carême, Passion, Pâques, Ascension, Pentecôte, Vierge, apôtres,
 * défunts, dimanche, commune). La clé rendue est le nom de la section de `Ordo/Prefationes` (`Adv` en
 * 1960 renvoie à `Adv_`, la clé reste `Adv`, comme l'oracle). Cinq points de décision, consultés dans
 * l'ordre, chacun avec les issues des précédents : `prefaceFromCommemoration`, `dataPrefaces`,
 * `adventPreface`, `firstClassFeastOnSundayPreface`, `saturdayOfOurLadyChristmastidePreface`.
 * Règles : CR n. 482-499 (à vérifier).
 */
import type { CalendarData } from '@vigilia/content-schema';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { readOfficeHeaders } from '../calendar/office-string.ts';
import { findFileHeaders } from '../data/office-header.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { DecisionOutcomes } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { MassFormulary } from './mass-formularies.ts';

/** Fichier des préfaces, du canon et du Hanc igitur (domaine `missa`). */
export const PREFATIONES_FILE = 'Ordo/Prefationes';

/** Préfaces que donne `Prefatio=` des données et que l'option `ignore-data-prefaces` écarte. */
const DATA_PREFACES: ReadonlySet<string> = new Set(['Sacramento', 'Baptista', 'Dedicatio']);

/** Choix de la chaîne : vrai pour l'option autre que `do` de chaque décision. */
type PrefaceChoices = {
  readonly fromCommemoration: boolean;
  readonly ignoreDataPrefaces: boolean;
  readonly skipAdvent: boolean;
  readonly skipSundayTrinity: boolean;
  readonly christmasSaturday: boolean;
};

const DO_CHOICES: PrefaceChoices = {
  fromCommemoration: true,
  ignoreDataPrefaces: false,
  skipAdvent: false,
  skipSundayTrinity: false,
  christmasSaturday: false,
};

/** Branche de la chaîne qui a donné le nom. */
type PrefaceBranch = 'proper' | 'advent' | 'season' | 'feast' | 'sunday' | 'common';

/**
 * Vrai si `Ordo/Prefationes` a la section (DO rend un texte vide sinon ; l'oracle, aucune clé).
 * @param data Instantané du calendrier.
 * @param section Nom de section (`Communis`, `C-common1962`, `H-Pent`).
 */
export function hasPrefationesSection(data: CalendarData, section: string): boolean {
  return findFileHeaders(data, 'missa', PREFATIONES_FILE)?.sectionNames.includes(section) ?? false;
}

/**
 * Préface d'une mémoire (l. 1092-1105) : si ni la règle ni le commun n'en donnent, la première mémoire
 * du jour dont la [Rule] (`setupstring`) a `Prefatio=X` ; ligne ajoutée à la règle, ou `null`. Lue aussi
 * par la composition (texte `*…*` de `Prefatio=X=texte;`, lot P13).
 * @param formulary Formulaire de la messe.
 */
export function findCommemorationPreface(formulary: MassFormulary): string | null {
  const { rule, communeRule, input } = formulary;
  if (/Prefatio=/i.test(rule.text) || /Prefatio/i.test(communeRule.text)) return null;
  for (const file of formulary.commemorations) {
    const text = readOfficeHeaders(input.data, input.domain, file, input.conditions)?.rule.text ?? '';
    const match = /Prefatio=([a-z0-9]+)(=.*?;)?/i.exec(text);
    if (match !== null) return `Prefatio=${match[1]!}${match[2] ?? ''}`;
  }
  return null;
}

/** Préface propre : `Prefatio1960=`, puis `Prefatio=` de la règle, puis celle du commun. */
function readProperPreface(rule: string, communeRule: string, choices: PrefaceChoices): string | null {
  const preface1960 = /Prefatio1960=([a-z0-9]+)/i.exec(rule);
  if (preface1960 !== null) return preface1960[1]!;
  for (const text of [rule, communeRule]) {
    const match = /Prefatio=([a-z0-9]+)/i.exec(text);
    if (match !== null && !(choices.ignoreDataPrefaces && DATA_PREFACES.has(match[1]!))) return match[1]!;
  }
  return null;
}

/** Préface du temps, hors Avent (l. 1111-1118), ou `null`. */
function findSeasonPreface(formulary: MassFormulary): string | null {
  const { week, date, dayOfWeek } = formulary.input;
  if ((date.month === 12 && date.day > 24) || (date.month === 1 && date.day === 1)) return 'Nat';
  if (date.month === 1 && date.day > 5 && date.day < 14) return 'Epi';
  if (/Quad[1-4]/i.test(week)) return 'Quad';
  if (/Quad[56]/i.test(week)) return 'Quad5';
  if (/Pasc[0-4]/i.test(week) || (/Pasc5/i.test(week) && dayOfWeek < 4)) return 'Pasch';
  if ((/Pasc5/i.test(week) && dayOfWeek > 3) || /Pasc6/i.test(week)) return 'Asc';
  return /Pasc7/i.test(week) ? 'Spiritu' : null;
}

/** Fête de Ire classe du sanctoral un dimanche (`firstClassFeastOnSundayPreface`). */
function isFirstClassSundayFeast(formulary: MassFormulary): boolean {
  const isSanctoral = /^Sancti\//.test(formulary.file ?? '');
  return isSanctoral && formulary.dayRank >= 6 && formulary.input.dayOfWeek === 0;
}

/** Vrai si l'option `common` ôte la préface de la Trinité (branche du dimanche, ou dimanche commémoré). */
const isSundayTrinitySkipped = (formulary: MassFormulary, choices: PrefaceChoices) =>
  choices.skipSundayTrinity && isFirstClassSundayFeast(formulary);

/**
 * Fin de la chaîne (l. 1119-1123) : Vierge (titre du rang), apôtres (commun `C2b`, `C3b`, `C4b` ; le
 * test `C1$` sur un nom en « .txt » est mort), défunts, dimanche, commune.
 */
function findFeastPreface(formulary: MassFormulary, choices: PrefaceChoices): [string, PrefaceBranch] {
  if (/Beata.*?Maria.*?Virg/i.test(formulary.rankLine?.line ?? '')) return ['Maria', 'feast'];
  if (/C[234]b/.test(formulary.commune ?? '')) return ['Apostolis', 'feast'];
  if (formulary.isRequiem) return ['Defunctorum', 'feast'];
  if (formulary.input.dayOfWeek === 0 && !isSundayTrinitySkipped(formulary, choices))
    return ['Trinitate', 'sunday'];
  return ['Communis', 'common'];
}

/** Préface d'une mémoire, si les choix la gardent (`prefaceFromCommemoration`, Trinité du dimanche). */
function readAddedPreface(
  formulary: MassFormulary,
  choices: PrefaceChoices,
  added: string | null,
): string | null {
  if (!choices.fromCommemoration || added === null) return null;
  return isSundayTrinitySkipped(formulary, choices) && /^Prefatio=Trinitate\b/i.test(added) ? null : added;
}

/** Chaîne de `prefatio`, sous des choix donnés : nom et branche. */
function selectPrefaceName(
  formulary: MassFormulary,
  choices: PrefaceChoices,
  added: string | null,
): { name: string; branch: PrefaceBranch } {
  const { date } = formulary.input;
  // n. 484b, lecture large : la préface de Noël prime sur la préface propre de la Vierge, du 2 au 5 janvier.
  const isChristmasSaturday =
    formulary.isSaturdayOffice && date.month === 1 && date.day >= 2 && date.day <= 5;
  if (choices.christmasSaturday && isChristmasSaturday) return { name: 'Nat', branch: 'season' };
  const kept = readAddedPreface(formulary, choices, added);
  const rule = kept === null ? formulary.rule.text : `${formulary.rule.text}\n${kept}`;
  const proper = readProperPreface(rule, formulary.communeRule.text, choices);
  if (proper !== null) return { name: proper, branch: 'proper' };
  if (/Adv[1-4]/i.test(formulary.input.week) && !choices.skipAdvent) return { name: 'Adv', branch: 'advent' };
  const season = findSeasonPreface(formulary);
  if (season !== null) return { name: season, branch: 'season' };
  const [name, branch] = findFeastPreface(formulary, choices);
  return { name, branch };
}

/** Décisions de la préface, avec le choix qu'elles règlent et l'option autre que `do`. */
const PREFACE_DECISIONS = [
  ['prefaceFromCommemoration', 'never', 'fromCommemoration'],
  ['dataPrefaces', 'ignore-data-prefaces', 'ignoreDataPrefaces'],
  ['adventPreface', 'trinity-or-common', 'skipAdvent'],
  ['firstClassFeastOnSundayPreface', 'common', 'skipSundayTrinity'],
  ['saturdayOfOurLadyChristmastidePreface', 'christmas-january-2-5', 'christmasSaturday'],
] as const;

type PrefaceDecision = (typeof PREFACE_DECISIONS)[number];

/** Vrai si la décision se pose ce jour-là, sous les choix déjà faits. */
function isPrefaceDecisionConsulted(
  id: PrefaceDecision[0],
  formulary: MassFormulary,
  choices: PrefaceChoices,
  added: string | null,
): boolean {
  const { date } = formulary.input;
  if (id === 'prefaceFromCommemoration') return added !== null;
  if (id === 'saturdayOfOurLadyChristmastidePreface')
    return formulary.isSaturdayOffice && date.month === 1 && date.day >= 2 && date.day <= 12;
  const reached = selectPrefaceName(formulary, choices, added);
  if (id === 'dataPrefaces') return reached.branch === 'proper' && DATA_PREFACES.has(reached.name);
  if (id === 'adventPreface') return reached.branch === 'advent';
  // Fête de Ire classe un dimanche, sans préface propre : la Trinité vient du dimanche (branche ou mémoire).
  const ownProper = readProperPreface(formulary.rule.text, formulary.communeRule.text, choices);
  return isFirstClassSundayFeast(formulary) && ownProper === null && reached.name === 'Trinitate';
}

/**
 * Préface telle que l'explication la nomme : la section retenue, ou « aucune » si elle manque à
 * `Ordo/Prefationes` (la clé vaut alors `null` ; relecture de P12, second tour).
 */
function describePreface(formulary: MassFormulary, name: string): string {
  return hasPrefationesSection(formulary.input.data, name) ? name : `aucune (${name} absente)`;
}

/** Applique une décision de la préface : choix retenu et trace. */
function decidePrefaceChoice(
  [id, other, flag]: PrefaceDecision,
  formulary: MassFormulary,
  choices: PrefaceChoices,
  added: string | null,
): { choices: PrefaceChoices; decision: AppliedDecision } {
  // `never` est l'option qui ôte la préface de la mémoire : son choix vaut faux.
  const otherValue = flag !== 'fromCommemoration';
  const evaluate = (value: boolean) => ({
    value,
    name: selectPrefaceName(formulary, { ...choices, [flag]: value }, added).name,
  });
  const outcomes = { do: () => evaluate(!otherValue), [other]: () => evaluate(otherValue) };
  const typed = outcomes as unknown as DecisionOutcomes<typeof id, ReturnType<typeof evaluate>>;
  const decided = decideWithTrace(id, typed, formulary.input.decisions, (outcome) =>
    describePreface(formulary, outcome.name),
  );
  return { choices: { ...choices, [flag]: decided.value.value }, decision: decided.decision };
}

/**
 * Préface de la messe : nom de la section de `Ordo/Prefationes`, ou `null` si elle n'y est pas.
 * @param formulary Formulaire de la messe.
 */
export function selectPreface(formulary: MassFormulary): string | null {
  const added = findCommemorationPreface(formulary);
  const recorder = formulary.input.decisions.recorder;
  let choices = DO_CHOICES;
  let isDecided = false;
  for (const entry of PREFACE_DECISIONS) {
    if (!isPrefaceDecisionConsulted(entry[0], formulary, choices, added)) continue;
    const decided = decidePrefaceChoice(entry, formulary, choices, added);
    choices = decided.choices;
    isDecided = true;
    const name = describePreface(formulary, selectPrefaceName(formulary, choices, added).name);
    recordStep(recorder, 'mass.preface', { mass: formulary.massNumber, name }, decided.decision);
  }
  const { name } = selectPrefaceName(formulary, choices, added);
  const shown = describePreface(formulary, name);
  if (!isDecided) recordStep(recorder, 'mass.preface', { mass: formulary.massNumber, name: shown });
  return hasPrefationesSection(formulary.input.data, name) ? name : null;
}
