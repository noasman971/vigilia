// Mémoires de la messe, d'après missa/propers.pl de Divinum Officium (`oratio`, l. 249-344 ; `setcc`,
// `getcc`, `world_mission_sunday`, `commemoratio`, l. 379-509) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires d'une messe (lot P11 ; ADR 0008, section 6.2 ; `docs/calendrier.md`, « Commémoraisons (lot
 * P11) ») : chaque fichier de la liste de la préséance (code 2 de `setcc`), mémoire incluse dans le
 * gagnant (code 10), Propagation de la foi le dimanche des Missions (code 10, option `do` de
 * `missionSundayCollect`), mémoire incluse de la mémoire retenue sous la IIe classe (code 22) ; clés de
 * `setcc`, ordre, limite de 1960 et plafond ; grandes litanies (`rogationsGreaterLitanies`). Le gagnant
 * de la messe n prend le suffixe `m<n>` si ce fichier existe (`hc` l. 1756-1760) ; ses en-têtes se lisent
 * avec le numéro de la messe dans les conditions (lot P12, `mass/mass-condition-context.ts`). Un texte
 * inclus `[Commemoratio Oratio]` se lit avec le temps (`tempore`) en plus, comme `setupstring` ; une
 * variante sous « non rubrica 1960 » (`Tempora/Pasc5-3`, `Pasc5-3t` : vigile de l'Ascension) passe par
 * le point de décision `nonRubrica1960Condition` (lot P13, relecture). Règles : CR n. 80, 81, 106-114,
 * 453 (à vérifier).
 *
 * La liste vaut pour une oraison (`$type` de `oratio`) : la collecte par défaut. DO refait la liste pour
 * la secrète et la postcommunion (`getcommemoratio($commemo, $type)`, `setcc` seulement si le texte
 * existe, limite comptée pour chaque oraison) : option `oration` (relecture de P13, second tour ; point
 * de décision `secretPostcommunionCommemorations`, `mass/oration-commemorations.ts`). Option
 * `propagation` : forme de la Propagation retenue par le plan (`coronationOnMissionSunday`).
 */
import type { CalendarData, FileId, StoredVariant } from '@vigilia/content-schema';
import { isMissionSunday, type MissionSundayCollect } from '../calendar/day-transfers.ts';
import { readOfficeHeaders, readOfficeString } from '../calendar/office-string.ts';
import type { DayInDomain } from '../compute-day.ts';
import { readHeaderSection } from '../data/office-header.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import { createMassInput } from '../mass/mass-condition-context.ts';
import { findMassFormularyFile } from '../mass/mass-formularies.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { computeTempusId, selectTextVariant } from '../text/text-conditions.ts';
import {
  identifyCommemoratedOffice,
  identifyEmbeddedCommemoration,
  isOutsideChristmasOctave,
  PROPAGATION_ID,
  type Commemoration,
} from './commemoration.ts';
import { createCommemorationCandidate } from './commemoration-candidate.ts';
import { selectCommemorations, type CommemorationCandidate } from './commemoration-order.ts';
import {
  isMassCommemorationComposed,
  type CommemorationDay,
  type MassOration,
} from './commemoration-sources.ts';
import { decideGreaterLitanies } from './greater-litanies.ts';
import { computeSetccKey } from './setcc-key.ts';

/**
 * Forme de l'oraison de la Propagation de la foi un dimanche des Missions : issue de
 * `missionSundayCollect`, ou `omitted` (option `coronation-only` de `coronationOnMissionSunday`).
 */
export type PropagationForm = MissionSundayCollect | 'omitted';

/** Options du calcul des mémoires d'une messe. */
export type MassCommemorationOptions = {
  /** Oraison (`$type` de `oratio`) : collecte par défaut. */
  readonly oration?: MassOration;
  /** Forme de la Propagation retenue par le plan ; par défaut, l'issue de `missionSundayCollect`. */
  readonly propagation?: PropagationForm | null;
};

/** Jour de la messe : celui de `oratio`, l'oraison, et les mémoires insérées jusqu'ici. */
type MassDay = CommemorationDay & {
  readonly isMissionSunday: boolean;
  readonly oration: MassOration;
  readonly propagation: PropagationForm | null;
  readonly inserted: Commemoration[];
};

/** Jour de la messe n, après la préséance (règle et rang du formulaire de la messe). */
function describeMassDay(
  day: DayInDomain,
  massNumber: number,
  input: { data: CalendarData; decisions: DecisionContext; options: MassCommemorationOptions },
): MassDay {
  const { data, decisions, options } = input;
  const massInput = createMassInput(day.candidates, massNumber, data, decisions);
  const { precedence, occurrence } = day;
  const winnerFile = findMassFormularyFile(precedence.winnerFile, massNumber, data);
  const variant =
    winnerFile === precedence.winnerFile || winnerFile === null
      ? null
      : readOfficeString(winnerFile, massInput);
  const winning = occurrence.winning.rank;
  const collect = day.candidates.transfer.missionSunday?.collect ?? null;
  return {
    input: massInput,
    winnerFile,
    winnerRank: variant === null ? precedence.rankLine : variant.rank,
    rank: precedence.rank,
    rule: variant === null ? precedence.rule : variant.rule,
    isFeriaDayName: /Feria/i.test(`${winning?.title ?? ''} ${winning?.oldRank ?? ''}`),
    isMissionSunday: isMissionSunday(massInput.date),
    oration: options.oration ?? 'Oratio',
    propagation: options.propagation === undefined ? collect : options.propagation,
    inserted: [],
  };
}

/**
 * Code 2 : un fichier de la liste (l. 293-309). `Sancti/../Commune/Propaganda` (ligne T17, un 20 octobre
 * dimanche) n'est dans la liste que sous l'option `do` de `missionSundayCollect` : la table de l'option
 * `sub-unica` n'a pas cette ligne (`transfer-rules.ts`, `addMissionSunday`).
 */
function insertCommemoratedOffice(file: FileId, day: MassDay): void {
  const id = identifyCommemoratedOffice(file);
  const headers = readOfficeHeaders(day.input.data, day.input.domain, file, day.input.conditions);
  const line = headers?.rank?.line ?? '';
  const isAdmitted =
    day.rank < 6 || /(Dominica|;;6)/i.test(line) || (/Tempora/i.test(file) && /;;[234]/.test(line));
  if (!isAdmitted || !isMassCommemorationComposed(file, day, day.oration)) return;
  const key = computeSetccKey(line, headers?.rule.text ?? '', 2, day.inserted.length, day.isMissionSunday);
  day.inserted.push({ id, file, origin: 'commemorated-office', key });
}

/** Mémoire incluse `[Commemoratio Oratio]` refusée par `commemoratio` (l. 492-502). */
function isEmbeddedTextRefused(item: FileId, text: string, day: MassDay): boolean {
  if (/!.*?(Octav|Dominica)/i.test(text) && !/Octav.*?Nativ/i.test(text)) return true;
  const isVigil = /!.*?Vigil/i.test(text);
  if (isVigil && matchesRule(day.rule, /no Vigil1960/i)) return true;
  return isVigil && /Sancti/i.test(item) && !/(08-14|06-23|06-28|08-09)/.test(item);
}

/**
 * `[Commemoratio <type>]` d'un fichier pour la messe (`%w` de DO, lu par `setupstring` avec tous les
 * sujets) : contexte des en-têtes et temps (`get_tempus_id`) ; variante choisie par `selectTextVariant`
 * (« non rubrica 1960 » : point de décision `nonRubrica1960Condition`, tracé au carnet de la messe).
 * Chaîne vide si la section n'existe pas ce jour-là.
 */
function readEmbeddedOration(day: MassDay, file: FileId, oration: MassOration = day.oration): string {
  const { data, domain, conditions, decisions, week, date, dayOfWeek } = day.input;
  const tempore = computeTempusId(week, date, dayOfWeek);
  const context = { ...conditions, subjects: { ...conditions.subjects, tempore } };
  const select = (variants: readonly StoredVariant[]) => selectTextVariant(variants, context, decisions);
  const section = `Commemoratio ${oration}`;
  return readHeaderSection(data, { domain, file, section }, context, select) ?? '';
}

/**
 * `commemoratio` (l. 461-509) : mémoire incluse dans un office, codes 10 et 22.
 * @param text Texte inclus, s'il est déjà lu (gagnant) ; sinon lu ici.
 */
function insertEmbedded(
  item: FileId,
  code: number,
  id: string,
  day: MassDay,
  text = readEmbeddedOration(day, item),
): void {
  if (text === '' || isEmbeddedTextRefused(item, text, day)) return;
  const headers = readOfficeString(item, day.input);
  const key = computeSetccKey(
    headers?.rank?.line ?? '',
    headers?.rule.text ?? '',
    code,
    day.inserted.length,
    day.isMissionSunday,
  );
  day.inserted.push({ id, file: item, origin: 'embedded', key });
}

/**
 * Codes 10 et 22 (l. 311-333), après les fichiers de la liste. L'octave se juge sur la collecte incluse
 * du gagnant (`$winner{'Commemoratio Oratio'}`, l. 318), quelle que soit l'oraison.
 */
function insertWinnerEmbedded(day: MassDay, precedence: DayInDomain['precedence']): void {
  const collectText = day.winnerFile === null ? '' : readEmbeddedOration(day, day.winnerFile, 'Oratio');
  const isOctaveText = /Octav/i.test(collectText) && !/Octav.*?Nativ/i.test(collectText);
  if (matchesRule(day.rule, /nocomm1960/i) || (isOctaveText && day.rank >= 5 && !day.isMissionSunday)) return;
  if (day.rank > 6.9 || (/Dominica/i.test(day.winnerRank?.line ?? '') && !day.isMissionSunday)) return;
  if (matchesRule(day.rule, /no commemoratio/i)) return;
  if (day.winnerFile !== null) {
    const text = day.oration === 'Oratio' ? collectText : readEmbeddedOration(day, day.winnerFile);
    insertEmbedded(day.winnerFile, 10, identifyEmbeddedCommemoration(day.winnerFile), day, text);
  }
  if (day.isMissionSunday && day.propagation === 'commemoration')
    insertEmbedded('Tempora/10-DUP', 10, PROPAGATION_ID, day);
  const retained = precedence.retainedCommemoration;
  if (day.rank < 5 && retained !== null)
    insertEmbedded(retained, 22, identifyEmbeddedCommemoration(retained), day);
}

/** Candidates de la messe, dans l'ordre d'insertion ; clés au-dessus de 999 (`getcc`). */
function listMassCandidates(day: DayInDomain, mass: MassDay): CommemorationCandidate[] {
  for (const file of day.precedence.commemorations) insertCommemoratedOffice(file, mass);
  insertWinnerEmbedded(mass, day.precedence);
  const temporal = day.precedence.temporalCommemoration;
  return mass.inserted
    .filter((item) => Number(item.key) > 999)
    .map((item) => createCommemorationCandidate(item, temporal, mass.input));
}

/**
 * Mémoires d'une messe, dans l'ordre où elles sont dites.
 * @param day Jour calculé dans le domaine de la messe (`computeDayInDomain`, `missa`).
 * @param massNumber Numéro de la messe (1 à 3).
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet (les mêmes que ceux du jour).
 * @param options Oraison (collecte par défaut ; étape `commemorations.mass-list` pour elle seule) et forme
 * de la Propagation.
 */
export function computeMassCommemorations(
  day: DayInDomain,
  massNumber: number,
  data: CalendarData,
  decisions: DecisionContext,
  options: MassCommemorationOptions = {},
): readonly Commemoration[] {
  const mass = describeMassDay(day, massNumber, { data, decisions, options });
  if (matchesRule(mass.rule, /omit .*? commemoratio/i)) return [];
  const candidates = listMassCandidates(day, mass);
  const winnerValue = mass.winnerRank?.rank ?? 0;
  const isSecondClass = winnerValue >= 5 || (mass.isFeriaDayName && winnerValue >= 4);
  const selection = {
    domain: 'missa' as const,
    isLimitedToOne: isSecondClass,
    isInChristmasOctave: !isOutsideChristmasOctave(mass.input.date),
    isLowerClass: !isSecondClass,
    decisions,
  };
  const said = decideGreaterLitanies(selectCommemorations(candidates, selection), isSecondClass, mass.input);
  const list = said.map((item) => item.id).join(', ');
  if (said.length > 0 && mass.oration === 'Oratio')
    recordStep(decisions.recorder, 'commemorations.mass-list', { mass: massNumber, list });
  return said;
}
