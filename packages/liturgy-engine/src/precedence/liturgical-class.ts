// Classe du jour, d'après horascommon.pl de Divinum Officium (`rankname`, l. 2039-2142, branches des
// rubriques de 1960) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Classe du jour (lot P10 ; ADR 0008, section 5.7 ; `docs/calendrier.md`, « Classe »). Libellé : celui de
 * DO, lu dans `Psalterium/Comment` (`[Festa]` sous « rubrica 196 », `[Dies Octavæ]`, `[classis]`,
 * `[Vigilia]`), jamais composé par le moteur. Numéro : I à IV selon la ligne de `[Festa]` (index 1 :
 * IV ; 2 à 4 : III ; 5 : II ; 6 et 7 : I ; 0, « Feria » : aucun), I pour un jour d'octave de Pâques ou de
 * la Pentecôte, II pour la vigile de l'Épiphanie (libellé « … Vigilia II. classis »).
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { readCommentLine, readOfficeHeaders } from '../calendar/office-string.ts';
import { confirmWithTrace } from '../calendar/calendar-decisions.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { OccurrenceInput } from './occurrence-state.ts';
import type { PrecedenceResult } from './precedence.ts';

/** Numéro de classe (I à IV). */
export type LiturgicalClassNumber = 1 | 2 | 3 | 4;

/** Classe du jour. */
export type LiturgicalClass = {
  /** I à IV, ou `null` (« Feria », libellé sans classe). */
  readonly classNumber: LiturgicalClassNumber | null;
  /** Libellé de DO (`rankname`). */
  readonly label: string;
  /** Branche de `rankname` qui l'a donné. */
  readonly branch: ClassBranch;
};

/** Branches de `rankname` (rubriques de 1960). */
export type ClassBranch =
  | 'rank'
  | 'epiphany-vigil'
  | 'simple-vigil'
  | 'saturday-office'
  | 'paschal-octave'
  | 'pentecost-vigil'
  | 'ascension-vigil'
  | 'advent-greater-feria'
  | 'feria';

/** Classe de chaque ligne de `[Festa]` (rubrica 196), lue le 10 décembre 2026 (T4.2). */
const CLASS_BY_FESTA_INDEX: readonly (LiturgicalClassNumber | null)[] = [null, 4, 3, 3, 3, 2, 1, 1];

/** Libellé et numéro d'une ligne de `[Festa]` (index : partie entière, comme un indice de tableau Perl). */
function readFesta(data: CalendarData, index: number, branch: ClassBranch): LiturgicalClass {
  const line = Math.trunc(index);
  return {
    classNumber: CLASS_BY_FESTA_INDEX[line] ?? null,
    label: readCommentLine(data, 'Festa', line),
    branch,
  };
}

/** Ce que lit `rankname`. */
type RanknameInput = {
  readonly winner: FileId;
  readonly rank: number;
  readonly title: string;
  readonly isSaturdayCommune: boolean;
};

/**
 * Première branche (l. 2051-2073) : titre sans Die, Feria, Sabbato ni « In Octava » en tête ; classe
 * selon le nombre du rang. Règles : CR n. 8, 10-12, 29-32, 36 (classes des jours, des dimanches, des
 * vigiles et des fêtes ; à vérifier). Libellés de la vigile de l'Épiphanie et d'une vigile de rang 2.5
 * au plus : propres à DO, aucun numéro du Code.
 */
function readRankBranch(data: CalendarData, input: RanknameInput): LiturgicalClass {
  const index = /Pasc5-3/.test(input.winner) ? 5 : input.rank;
  if (/Vigilia Epi/i.test(input.title)) {
    const label = `${readCommentLine(data, 'Festa', 2)} ${readCommentLine(data, 'Vigilia', 0)} II. ${readCommentLine(data, 'classis', 0)}`;
    return { classNumber: 2, label, branch: 'epiphany-vigil' };
  }
  if (/^In Vigilia/i.test(input.title) && input.rank <= 2.5) return readFesta(data, 1, 'simple-vigil');
  return readFesta(data, index, 'rank');
}

/**
 * Autres branches (l. 2095-2139) : office de la Vierge le samedi (commun C10), jours dans les octaves de
 * Pâques et de la Pentecôte, vigiles de la Pentecôte et de l'Ascension, féries du 17 au 24 décembre,
 * autres féries selon le nombre. Règles : CR n. 22-26, 30b, 31a, 66, 78 ; n. 91, n° 27 (à vérifier).
 */
function readOtherBranch(
  data: CalendarData,
  input: RanknameInput,
  occurrence: OccurrenceInput,
): LiturgicalClass {
  const { month, day } = occurrence.date;
  if (input.isSaturdayCommune) return readFesta(data, 1, 'saturday-office');
  if (/Pasc[07]-[1-6]/.test(input.winner)) {
    const label = `${readCommentLine(data, 'Dies Octavæ', 0)} I. ${readCommentLine(data, 'classis', 0)}`;
    return { classNumber: 1, label, branch: 'paschal-octave' };
  }
  if (/Pasc6-6/.test(input.winner)) return readFesta(data, 6, 'pentecost-vigil');
  if (/Pasc5-3/.test(input.winner)) return readFesta(data, 5, 'ascension-vigil');
  if (month === 12 && day > 16 && day < 25 && occurrence.dayOfWeek !== 0) {
    return readFesta(data, 5, 'advent-greater-feria');
  }
  return readFesta(data, input.rank === 4.9 ? 5 : input.rank, 'feria');
}

/** Libellé de DO pour le gagnant (`rankname`, rubriques de 1960). Règles : CR n. 91 (à vérifier). */
function computeRankname(input: RanknameInput, occurrence: OccurrenceInput): LiturgicalClass {
  const isFirstBranch =
    !/(?:Die|Feria|Sabbato|^In Octava)/i.test(input.title) &&
    (!/Pasc[07]-[1-6]/.test(input.winner) || occurrence.dayOfWeek === 0);
  return isFirstBranch
    ? readRankBranch(occurrence.data, input)
    : readOtherBranch(occurrence.data, input, occurrence);
}

/**
 * Classe du jour. Le titre est celui du [Rank] du gagnant lu par `setupstring` (sans `officestring`).
 * La branche de l'office de la Vierge le samedi (commun C10) consulte `saturdayOfficeClass`
 * (affichage). Règles : CR n. 91 (à vérifier).
 * @param precedence Préséance du jour.
 * @param input Contexte de l'occurrence.
 */
export function computeLiturgicalClass(
  precedence: PrecedenceResult,
  input: OccurrenceInput,
): LiturgicalClass {
  const winner = precedence.winnerFile ?? '';
  const headers =
    winner === '' ? null : readOfficeHeaders(input.data, input.domain, winner, input.conditions);
  const rankname = computeRankname(
    {
      winner,
      rank: precedence.rank,
      title: headers?.rank?.title ?? '',
      isSaturdayCommune: precedence.commune !== null && /C10/.test(precedence.commune.name),
    },
    input,
  );
  const decision = decideSaturdayOfficeClass(rankname, input);
  const parameters = { label: rankname.label, branch: rankname.branch };
  recordStep(input.decisions.recorder, 'class.label', parameters, decision);
  return rankname;
}

/**
 * `saturdayOfficeClass` (affichage, une option) : le libellé de DO pour l'office de la Vierge le samedi.
 * Consultée chaque fois que la classe vient de la branche du commun C10 (`hc` l. 2095-2096) : office
 * posé par l'occurrence (`Commune/C10x`), et `Sancti/07-16sab` (T8, `ex C10`). Règles : CR n. 91,
 * n° 27 (à vérifier).
 */
function decideSaturdayOfficeClass(
  rankname: LiturgicalClass,
  input: OccurrenceInput,
): AppliedDecision | null {
  if (rankname.branch !== 'saturday-office') return null;
  const describe = (label: string) => label;
  return confirmWithTrace('saturdayOfficeClass', rankname.label, input.decisions, describe).decision;
}
