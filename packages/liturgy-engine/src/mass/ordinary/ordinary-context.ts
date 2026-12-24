// Contexte de l'ordinaire, d'après missa/ordo.pl de Divinum Officium (`ordo` l. 16-19 : $solemn du
// triduum) et missa/propers.pl (`DeTemporePassionis` l. 1336-1346, `replaceNpb` l. 814-834) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Ce que lisent les crochets et les appels de l'Ordo : messe du plan, semaine, forme solennelle imposée au
 * triduum, temps de la Passion, noms du pape et de l'évêque.
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import { createExplanationRecorder } from '../../explanation/explanation-step.ts';
import type { EngineSettings } from '../../settings.ts';
import type { PieceSource } from './ordinary-types.ts';
import type { TextReader, TextSource } from '../../text/text-resolution.ts';
import { createMassInput } from '../mass-condition-context.ts';
import type { MassPlan, PlannedMass } from '../mass-plan.ts';
import { createMassReader, findPlannedMass } from '../mass-reader.ts';

/** Contexte d'une messe pour l'ordinaire. */
export type OrdinaryContext = {
  readonly mass: PlannedMass;
  /** Règle du formulaire (`$rule`). */
  readonly rule: string;
  /** Lecteur des textes (contexte complet du jour) ; son carnet est celui de l'ordinaire. */
  readonly reader: TextReader;
  /** Semaine (`$dayname[0]`). */
  readonly week: string;
  /** Parties de la messe solennelle (`$solemn`) : DO les impose aux messes du Jeudi saint. */
  readonly isSolemn: boolean;
  /** Messe du temps de la Passion (`DeTemporePassionis`). */
  readonly isPassiontide: boolean;
};

/**
 * `DeTemporePassionis` : formulaire du temporal, de la semaine `Quad5` au vendredi de `Quad6`, sauf la
 * fête de Notre-Dame des Sept Douleurs, que DO range au temporal.
 * @param mass Messe du plan.
 * @param week Semaine (`Quad5`).
 * @param dayOfWeek Jour de la semaine (0 : dimanche).
 */
export function isPassiontideMass(mass: PlannedMass, week: string, dayOfWeek: number): boolean {
  const isInPassiontide = /Quad5/i.test(week) || (/Quad6/.test(week) && dayOfWeek < 6);
  if (!isInPassiontide || !/Tempora/i.test(mass.file ?? '')) return false;
  return !/Septem Dolorum/i.test(mass.rankLine?.line ?? '');
}

/**
 * Contexte de l'ordinaire d'une messe du plan, avec son propre carnet.
 * @param plan Plan de la messe du jour.
 * @param massNumber Numéro de la messe.
 * @param data Instantané du calendrier.
 * @param texts Lecture des textes.
 * @param settings Politique, options imposées, noms du pape et de l'évêque.
 * @throws RangeError si le plan n'a pas cette messe.
 */
export function createOrdinaryContext(
  plan: MassPlan,
  massNumber: number,
  data: CalendarData,
  texts: TextLookup,
  settings: EngineSettings,
): OrdinaryContext {
  const mass = findPlannedMass(plan, massNumber);
  const decisions = { settings, recorder: createExplanationRecorder() };
  // Lecture des en-têtes déjà notée par `composeMass` : carnet jetable.
  const scratch = { settings, recorder: createExplanationRecorder() };
  const { week } = createMassInput(plan.day.candidates, massNumber, data, scratch);
  return {
    mass,
    rule: mass.rule.text,
    reader: createMassReader(plan, mass, { data, texts, decisions, week }),
    week,
    isSolemn: /Quad6-[456]/i.test(mass.file ?? ''),
    isPassiontide: isPassiontideMass(mass, week, plan.dayOfWeek),
  };
}

/** Lecteur aux sources vides : chaque morceau a les siennes. */
export function isolateSources(reader: TextReader): TextReader {
  return { ...reader, sources: [] };
}

/**
 * Sources d'un morceau, sections entières.
 * @param sources Textes lus.
 */
export function describeWholeSources(sources: readonly TextSource[]): PieceSource[] {
  return sources.map((source) => ({ ...source, lines: null }));
}

/**
 * `replaceNpb(…, 'o')` : « N.p » et « N.b » remplacés par l'ablatif des réglages, ou par « N. ». Le moteur
 * ne décline rien (`docs/messe.md`, « Noms du pape et de l'évêque »).
 * @param text Ligne de l'Ordo ou partie ajoutée.
 * @param settings Réglages (`popeName`, `bishopName`).
 */
export function replaceCanonNames(text: string, settings: EngineSettings): string {
  return text
    .replace(/N\.p/gu, () => settings.popeName?.ablative ?? 'N.')
    .replace(/N\.b/gu, () => settings.bishopName?.ablative ?? 'N.');
}
