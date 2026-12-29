// Candidat du temporal, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 136-199) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Candidat du temporal d'un jour (ADR 0008, section 5.3 ; `docs/calendrier.md`, « Temporal »). Lignes
 * relues le 10 décembre 2026 : `$tday` (l. 141), remplacement de 1960 (l. 146-148), transfert d'un
 * fichier du temporal (l. 162-166), office transféré ailleurs (l. 167-172), existence du fichier
 * (l. 174), `officestring` (l. 182). Le lendemain vu de la veille (`$tomorrow`) est au lot L6 : seul le nom
 * de la semaine y change (`next-day-week.ts`). Non porté : `$initia` (Matines, lot L12), les transferts
 * permanents (`$permTransfer`, propres locaux).
 */
import type { FileId, TextDomain } from '@vigilia/content-schema';
import { computeDayOfWeek, computeDayOfYear, type CivilDate } from '../dates/civil-date.ts';
import { computeEasterDate } from '../dates/computus.ts';
import { computeLiturgicalWeek, describeWeekDay, type LiturgicalWeek } from '../dates/liturgical-week.ts';
import { isLatinFile } from '../data/domain-fallback.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import { confirmWithTrace } from './calendar-decisions.ts';
import { findDayTransferDestination, type DayTransfer } from './day-transfers.ts';
import { computeNextDayWeek } from './next-day-week.ts';
import { readOfficeString, type OfficeHeaders, type OfficeStringInput } from './office-string.ts';
import { findTemporalSubstitution } from './temporal-substitutions.ts';

/** Candidat du temporal. */
export type TemporalCandidate = {
  /** Nom de la semaine (`getweek`). */
  readonly week: LiturgicalWeek;
  /** Trace de `twentyThreeSundaysAfterPentecost` la semaine où le XXIIIe dimanche est omis, sinon `null`. */
  readonly weekDecision: AppliedDecision | null;
  /** Fichier du jour (`$tday`, `Tempora/Pent19-3`, `Tempora/Nat02`). */
  readonly dayFile: FileId;
  /** Remplacement de 1960 (`Generale.txt`), ou `null`. */
  readonly substitution: FileId | null;
  /** Fichier retenu (`$tfile`) : du jour, remplacé ou transféré ici ; `null` s'il est transféré ailleurs. */
  readonly file: FileId | null;
  /** Vrai si `file` vient d'une ligne de transfert (Saint Nom, dimanche dans l'octave de Noël). */
  readonly isTransferredIn: boolean;
  /** En-têtes après `officestring` ; `null` si le fichier n'existe pas (`$tname` vide). */
  readonly office: OfficeHeaders | null;
};

/**
 * Semaine du jour. Le nom `Pent24` d'une semaine qui est la XXIIIe après la Pentecôte (année à
 * 23 dimanches, CR n. 18) consulte `twentyThreeSundaysAfterPentecost` (`Date` l. 69-71).
 */
function computeWeek(date: CivilDate, domain: TextDomain, input: OfficeStringInput) {
  const week =
    input.moment?.kind === 'eve'
      ? computeNextDayWeek(input.moment.civilDate, domain)
      : computeLiturgicalWeek(date, domain);
  if (week !== 'Pent24') return { week, weekDecision: null };
  const pentecost = computeDayOfYear(computeEasterDate(date.year)) + 49;
  if (Math.floor((computeDayOfYear(date) - pentecost) / 7) !== 23) return { week, weekDecision: null };
  const describe = (value: LiturgicalWeek) => `${value} (XXIIIe dimanche omis)`;
  const decided = confirmWithTrace('twentyThreeSundaysAfterPentecost', week, input.decisions, describe);
  return { week: decided.value, weekDecision: decided.decision };
}

/**
 * Candidat du temporal d'un jour, dans un domaine.
 * @param transfer Transferts du jour (`computeDayTransfer`).
 * @param input Instantané, domaine, jour, conditions, décisions.
 */
export function computeTemporalCandidate(transfer: DayTransfer, input: OfficeStringInput): TemporalCandidate {
  const { date, domain, data } = input;
  const { week, weekDecision } = computeWeek(date, domain, input);
  const dayFile = `Tempora/${describeWeekDay(week, computeDayOfWeek(date))}`;
  const substitution = findTemporalSubstitution(data, dayFile);
  let file: FileId | null = transfer.temporalFile ?? substitution ?? dayFile;
  if (transfer.temporalFile === null && findDayTransferDestination(file, transfer, input.decisions) !== null)
    file = null;
  const isReadable = file !== null && (isLatinFile(data, domain, file) || /Epi0/i.test(week));
  return {
    week,
    weekDecision,
    dayFile,
    substitution,
    file,
    isTransferredIn: transfer.temporalFile !== null,
    office: isReadable && file !== null ? readOfficeString(file, input) : null,
  };
}
