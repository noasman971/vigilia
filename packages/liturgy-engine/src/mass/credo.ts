// Credo de la messe, d'après missa/propers.pl de Divinum Officium (`Credo`, l. 983-1021) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Credo (lot P12 ; `docs/messe.md`, « Credo »). Port de `Credo` (option `do`), puis deux points de
 * décision : `credoSecondClassFeasts` (fêtes de IIe classe du sanctoral) et `credoThirdClassMarianFeasts`
 * (11 février, 12 septembre). Règles : CR n. 475, 476 (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { readOfficeHeaders } from '../calendar/office-string.ts';
import { createHeaderConditionContext } from '../data/office-header.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { MassFormulary } from './mass-formularies.ts';

/** Rang d'une octave qui donne le Credo (l. 989). */
function isOctaveRank(line: string): boolean {
  return /Octav/i.test(line) && !/post Octavam/i.test(line) && !/Simplex/i.test(line);
}

/**
 * `Credo` (option `do`) : vrai si le Credo est omis. Les branches de la mémoire retenue et des
 * mémoires (l. 990-1008) exigent une version autre que 1960 : mortes ici.
 */
function isCredoOmittedByDo(formulary: MassFormulary): boolean {
  const { rule, communeRule, input } = formulary;
  const rankLine = formulary.rankLine?.line ?? '';
  const isSanctoralFeast =
    formulary.dayRank >= 5 && /Sancti/.test(formulary.file ?? '') && !/Vigil/i.test(rankLine);
  let isOmitted = !(input.dayOfWeek === 0 || isSanctoralFeast || isOctaveRank(rankLine));
  if (
    matchesRule(rule, /no Credo/i) ||
    (matchesRule(communeRule, /no Credo/i) && !matchesRule(rule, /Credo/i))
  ) {
    isOmitted = true;
  } else if (matchesRule(rule, /Credo/i) || matchesRule(communeRule, /Credo/i)) {
    isOmitted = false;
  }
  return isOmitted || matchesRule(rule, /CredoDA/i);
}

/** Fête de IIe classe du sanctoral (`$rank` de 5 à moins de 6), hors vigile. */
function isSecondClassSanctoralFeast(formulary: MassFormulary): boolean {
  const rankLine = formulary.rankLine?.line ?? '';
  const { dayRank } = formulary;
  return /^Sancti\//.test(formulary.file ?? '') && dayRank >= 5 && dayRank < 6 && !/Vigil/i.test(rankLine);
}

const LORDS_FEAST_PATTERN = /Festum Domini/i;

/**
 * Marque `Festum Domini` de la messe ou de l'office du même fichier. La liste de l'office est la plus
 * complète (`Sancti/01-13`, Baptême du Seigneur, n'a la marque qu'à l'office ; `lordsFeastsList`).
 */
function isLordsFeast(formulary: MassFormulary): boolean {
  const { file, input } = formulary;
  if (matchesRule(formulary.rule, LORDS_FEAST_PATTERN)) return true;
  if (file === null) return false;
  const office = readOfficeHeaders(
    input.data,
    'horas',
    file,
    createHeaderConditionContext(input.date, 'horas'),
  );
  return office !== null && matchesRule(office.rule, LORDS_FEAST_PATTERN);
}

/**
 * Fête listée par n. 475c et 475e (lecture mécanique, **supposée**) : fête du Seigneur (marque
 * `Festum Domini` de la messe ou de l'office), de la Vierge (commun C11, ou titre « Maria… Virg… »),
 * d'un apôtre ou d'un évangéliste (titre), Chaire de S. Pierre (22 février), S. Barnabé (11 juin).
 */
function isListedCredoFeast(formulary: MassFormulary): boolean {
  const title = formulary.rankLine?.title ?? '';
  if (isLordsFeast(formulary)) return true;
  // « Mariæ » : pas de `\b` après « æ » (non ASCII) ; un espace suit le nom.
  if (/C11/.test(formulary.commune ?? '') || /Mari(?:a|æ|ae)\s.*Virg/i.test(title)) return true;
  if (/Apostol|Evangelist/i.test(title)) return true;
  return /^Sancti\/(?:02-22|06-11)/.test(formulary.file ?? '');
}

/** Dimanche, ou octave de Noël, de Pâques, de la Pentecôte (n. 475a, 475d). */
function isCredoSeasonDay(formulary: MassFormulary): boolean {
  const { date, week, dayOfWeek } = formulary.input;
  const isChristmasOctave = (date.month === 12 && date.day >= 25) || (date.month === 1 && date.day === 1);
  return dayOfWeek === 0 || isChristmasOctave || /^Pasc[07]$/.test(week);
}

const describe = (said: boolean) => (said ? 'Credo' : 'sans Credo');

/** Points de décision du Credo, s'ils sont consultés ce jour-là ; issue et trace. */
function decideCredo(
  formulary: MassFormulary,
  doSaid: boolean,
): { said: boolean; decision: AppliedDecision | null } {
  const context = formulary.input.decisions;
  if (isSecondClassSanctoralFeast(formulary)) {
    const isKept = isCredoSeasonDay(formulary) || isListedCredoFeast(formulary);
    const outcomes = { do: () => doSaid, 'listed-feasts-only': () => doSaid && isKept };
    const decided = decideWithTrace('credoSecondClassFeasts', outcomes, context, describe);
    return { said: decided.value, decision: decided.decision };
  }
  if (/^Sancti\/(?:02-11|09-12)/.test(formulary.file ?? '') && formulary.dayRank < 5) {
    const outcomes = { do: () => doSaid, 'no-credo': () => false };
    const decided = decideWithTrace('credoThirdClassMarianFeasts', outcomes, context, describe);
    return { said: decided.value, decision: decided.decision };
  }
  return { said: doSaid, decision: null };
}

/**
 * Vrai si le Credo est dit à cette messe. Sans objet pour une messe « Full text », comme le Gloria
 * (`isGloriaSaid`).
 * @param formulary Formulaire de la messe.
 */
export function isCredoSaid(formulary: MassFormulary): boolean {
  const { said, decision } = decideCredo(formulary, !isCredoOmittedByDo(formulary));
  recordStep(
    formulary.input.decisions.recorder,
    'mass.credo',
    { mass: formulary.massNumber, outcome: said ? 'dit' : 'omis' },
    decision,
  );
  return said;
}
