// Mémoires de l'office en cours d'insertion, d'après orationes.pl de Divinum Officium (`oratio`, l. 299-338, 483-501
// et 535-601) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Ce que Laudes et Vêpres ont en commun (phase 5, lot L7 ; `docs/calendrier.md`, « Commémoraisons (lot P11) » ;
 * `docs/office.md`, section 3.4) : la table des mémoires (`%cc`), l'indice de DO (`$ccind`), les pièces incluses d'un
 * office, la clé d'un fichier, puis l'ordre et la limite de 1960.
 */
import type { FileId } from '@vigilia/content-schema';
import { readCivilDate, readOfficeString } from '../calendar/office-string.ts';
import type { RuleLines } from '../data/rule-lines.ts';
import type { HourCommemoration, HourCommemorationOrigin, OfficeSide } from '../office/office-types.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import {
  formatPerlNumber,
  identifyEmbeddedCommemoration,
  isOutsideChristmasOctave,
  type Commemoration,
} from './commemoration.ts';
import { createCommemorationCandidate } from './commemoration-candidate.ts';
import { selectCommemorations } from './commemoration-order.ts';
import type { CommemorationDay } from './commemoration-sources.ts';
import {
  computePieceKey,
  expandCommemorationTitles,
  isPieceOmitted,
  splitCommemorationPieces,
} from './embedded-commemorations.ts';

/** D'où vient une mémoire : sa liste, le côté que DO lit (`$ind`), la [Rule] de son office. */
export type CommemorationSource = {
  readonly origin: HourCommemorationOrigin;
  readonly side: OfficeSide;
  readonly ruleLines: RuleLines;
};

/** Mémoire insérée, avec sa source. */
export type InsertedCommemoration = { readonly commemoration: Commemoration } & CommemorationSource;

/** Mémoires en cours d'insertion : clé → mémoire (une clé reprise remplace la précédente, comme `%cc`). */
export type Insertion = { index: number; readonly byKey: Map<string, InsertedCommemoration> };

/** Insertion vide. */
export function createInsertion(): Insertion {
  return { index: 0, byKey: new Map() };
}

/**
 * Insère une mémoire sous sa clé.
 * @param insertion Insertion, modifiée.
 * @param commemoration Mémoire, avec sa clé.
 * @param source D'où elle vient.
 */
export function insertCommemoration(
  insertion: Insertion,
  commemoration: Commemoration,
  source: CommemorationSource,
): void {
  insertion.byKey.set(commemoration.key ?? '', { commemoration, ...source });
}

/** Section `[Commemoratio…]` d'un office, à couper en pièces. */
export type EmbeddedSection = {
  /** Fichier qui la contient. */
  readonly file: FileId;
  readonly text: string;
  readonly side: OfficeSide;
  readonly ruleLines: RuleLines;
  /** Faux pour l'office de la concurrence : DO n'y donne pas de clé à part à une octave (l. 443-450). */
  readonly hasOctaveKey?: boolean;
};

/**
 * Pièces incluses d'un fichier, gardées, avec leur clé (l. 299-338, 419-453, 535-576).
 * @param section Section lue.
 * @param day Jour où elles se disent.
 * @param insertion Insertion, modifiée.
 */
export function insertEmbeddedPieces(
  section: EmbeddedSection,
  day: CommemorationDay,
  insertion: Insertion,
): void {
  const { file, text, side, ruleLines, hasOctaveKey = true } = section;
  if (text === '') return;
  const date = readCivilDate(day.input);
  for (const piece of splitCommemorationPieces(expandCommemorationTitles(text, day.input))) {
    if (isPieceOmitted(piece, { date, file })) continue;
    insertion.index += 1;
    const titled = piece.startsWith('!') ? piece : `!${piece}`;
    const key = computePieceKey(titled, insertion.index, hasOctaveKey);
    const id = identifyEmbeddedCommemoration(file);
    const commemoration: Commemoration = { id, file, origin: 'embedded', key: formatPerlNumber(key) };
    insertCommemoration(insertion, commemoration, { origin: 'embedded', side, ruleLines });
  }
}

/**
 * Clé d'un fichier commémoré (l. 483-501) : 10000 − 1000 × rang + indice (7000 : dimanche, `01-05`).
 * @param file Fichier.
 * @param day Jour où sa mémoire se dit.
 * @param index Indice de DO après incrément (`$ccind`).
 */
export function computeOfficeKey(file: FileId, day: CommemorationDay, index: number): string {
  const rank = readOfficeString(file, day.input)?.rank;
  const isSunday = /Dominic[aæ]|Dominica/i.test(rank?.title ?? '') || /01-05$/.test(file);
  return formatPerlNumber(10000 - (isSunday ? 7000 : (rank?.rank ?? 0) * 1000) + index);
}

/** Mémoire insérée, telle que l'heure la rend. */
function describeInserted({
  commemoration,
  origin,
  side,
  ruleLines,
}: InsertedCommemoration): HourCommemoration {
  const { id, file, key } = commemoration;
  return { id, file, origin, side, key, ruleLines };
}

/**
 * Toutes les mémoires insérées, sans ordre ni limite.
 * @param insertion Mémoires insérées.
 */
export function listInsertedCommemorations(insertion: Insertion): HourCommemoration[] {
  return [...insertion.byKey.values()].map(describeInserted);
}

/** Ce que lit la sélection finale. */
export type InsertedSelection = {
  readonly day: CommemorationDay;
  /** Temporal que l'occurrence a mis en tête de la liste (mémoire « du temps » de DO), ou `null`. */
  readonly temporal: FileId | null;
  readonly decisions: DecisionContext;
};

/**
 * Mémoires dites, dans l'ordre : ordre de DO, puis une seule aux jours de IIe classe ou plus (l. 591-601). Règles :
 * CR n. 111, 113 (à vérifier).
 * @param insertion Mémoires insérées.
 * @param selection Jour, mémoire du temps, réglages et carnet.
 */
export function selectInsertedCommemorations(
  insertion: Insertion,
  { day, temporal, decisions }: InsertedSelection,
): HourCommemoration[] {
  const inserted = [...insertion.byKey.values()];
  const candidates = inserted.map(({ commemoration }) =>
    createCommemorationCandidate(commemoration, temporal, day.input),
  );
  const winnerValue = day.winnerRank?.rank ?? 0;
  const isLimited = winnerValue >= 5 || (day.isFeriaDayName && winnerValue >= 4);
  const said = selectCommemorations(candidates, {
    domain: 'horas',
    isLimitedToOne: isLimited,
    isInChristmasOctave: !isOutsideChristmasOctave(readCivilDate(day.input)),
    isLowerClass: !isLimited,
    decisions,
  });
  return said.flatMap(({ key }) =>
    inserted.filter(({ commemoration }) => commemoration.key === key).map(describeInserted),
  );
}

/**
 * Identifiants joints, pour l'explication.
 * @param commemorations Mémoires.
 */
export function describeCommemorationIds(commemorations: readonly { readonly id: string }[]): string {
  return commemorations.map((item) => item.id).join(', ');
}
