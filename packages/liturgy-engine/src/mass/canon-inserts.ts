// Communicantes et Hanc igitur, d'après missa/propers.pl de Divinum Officium (`specials`, l. 43-48 ;
// `communicantes`, l. 1161-1184 ; `hancigitur`, l. 1186-1192) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Communicantes et Hanc igitur (lot P12 ; `docs/messe.md`, « Canon »). Clés de l'oracle : nom de la
 * section de `Ordo/Prefationes` (`C-common1962`, `C-Nat1962`…, `H-Pent`), ou `winner:Communicantes`
 * quand la règle du formulaire dit « Communicantes » (Jeudi saint, messe du soir) : DO met alors la
 * section [Communicantes] du formulaire à la place des deux. Point de décision
 * `pentecostVigilHancIgitur` à la vigile de la Pentecôte. Règles : CR n. 501 (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { findFileHeaders } from '../data/office-header.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { MassFormulary } from './mass-formularies.ts';
import { hasPrefationesSection } from './preface.ts';

/** Clé du Communicantes et du Hanc igitur pris dans le formulaire (section [Communicantes]). */
export const WINNER_COMMUNICANTES_KEY = 'winner:Communicantes';

/** Hanc igitur de la Pentecôte (`Ordo/Prefationes`). */
const PENTECOST_HANC_IGITUR = 'H-Pent';

/** Communicantes et Hanc igitur d'une messe (clés), ou `null` : ceux de l'ordinaire. */
export type CanonInserts = {
  readonly communicantes: string | null;
  readonly hancIgitur: string | null;
};

/**
 * Nom du Communicantes (l. 1166-1182, sans les octaves de l'Épiphanie et de l'Ascension, ôtées en
 * 1960) : Noël du 25 décembre au 1er janvier, Épiphanie le 6 janvier, octave de Pâques, Ascension
 * (jeudi de `Pasc5`), Pentecôte (octave, et samedi de `Pasc6`), sinon commun ; suffixe `1962`.
 */
function findCommunicantesName(formulary: MassFormulary): string {
  const { week, date, dayOfWeek } = formulary.input;
  const name =
    (date.month === 12 && date.day > 24) || (date.month === 1 && date.day === 1)
      ? 'Nat'
      : date.month === 1 && date.day === 6
        ? 'Epi'
        : /Pasc0/.test(week)
          ? 'Pasc'
          : /Pasc5/.test(week) && dayOfWeek === 4
            ? 'Asc'
            : /Pasc7/i.test(week) || (/Pasc6/.test(week) && dayOfWeek === 6)
              ? 'Pent'
              : 'common';
  return `C-${name}1962`;
}

/** Vrai si la messe est la vigile de la Pentecôte (samedi de `Pasc6`). */
function isPentecostVigil(formulary: MassFormulary): boolean {
  return /Pasc6/.test(formulary.input.week) && formulary.input.dayOfWeek === 6;
}

/** Hanc igitur (l. 1186-1192 : octaves de Pâques et de la Pentecôte), avec `pentecostVigilHancIgitur`. */
function decideHancIgitur(formulary: MassFormulary): {
  key: string | null;
  decision: AppliedDecision | null;
} {
  const doKey = /Pasc[07]/.test(formulary.input.week) ? PENTECOST_HANC_IGITUR : null;
  if (!isPentecostVigil(formulary)) return { key: doKey, decision: null };
  const outcomes = { do: () => doKey, 'from-vigil': () => PENTECOST_HANC_IGITUR };
  const describe = (key: string | null) => key ?? 'ordinaire';
  const decided = decideWithTrace('pentecostVigilHancIgitur', outcomes, formulary.input.decisions, describe);
  return { key: decided.value, decision: decided.decision };
}

/** Vrai si le formulaire a une section [Communicantes] (`$winner{Communicantes}`). */
function hasWinnerCommunicantes(formulary: MassFormulary): boolean {
  if (formulary.file === null) return false;
  const headers = findFileHeaders(formulary.input.data, 'missa', formulary.file);
  return headers?.sectionNames.includes('Communicantes') ?? false;
}

/**
 * Communicantes et Hanc igitur d'une messe.
 * @param formulary Formulaire de la messe.
 */
export function selectCanonInserts(formulary: MassFormulary): CanonInserts {
  const recorder = formulary.input.decisions.recorder;
  const mass = formulary.massNumber;
  if (matchesRule(formulary.rule, /Communicantes/)) {
    const key = hasWinnerCommunicantes(formulary) ? WINNER_COMMUNICANTES_KEY : null;
    recordStep(recorder, 'mass.communicantes', { mass, key: key ?? 'aucune' });
    return { communicantes: key, hancIgitur: key };
  }
  const name = findCommunicantesName(formulary);
  const communicantes = hasPrefationesSection(formulary.input.data, name) ? name : null;
  recordStep(recorder, 'mass.communicantes', { mass, key: communicantes ?? 'aucune' });
  const hanc = decideHancIgitur(formulary);
  const hancIgitur =
    hanc.key !== null && hasPrefationesSection(formulary.input.data, hanc.key) ? hanc.key : null;
  recordStep(recorder, 'mass.hanc-igitur', { mass, key: hancIgitur ?? 'ordinaire' }, hanc.decision);
  return { communicantes, hancIgitur };
}
