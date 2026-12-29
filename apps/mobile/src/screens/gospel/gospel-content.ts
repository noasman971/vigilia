/** Contenu de l'écran « L'évangile du jour » : le latin de la messe, composé par le moteur. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { CalendarData } from '@vigilia/content-schema';
import { resolveTokens } from '@vigilia/text-markup';
import { findGospelGravure } from '../../gravures/choose-gravure.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import { nameCelebrationOf, type CelebrationName } from '../../liturgy/celebration-name.ts';
import { describeDay, type DayView } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { GOSPEL_CONTEXT, readGospel, readGospelReference } from '../../liturgy/gospel.ts';
import {
  buildDisplayBlocks,
  type DisplayBlock,
  type DisplaySettings,
} from '../../prayer-text/display-blocks.ts';
import { createTokenResolver } from '../mass/mass-passages.ts';
import { selectMass } from '../mass/mass-request.ts';

/** Une messe du jour, dans le choix montré quand il y en a plusieurs. */
export type GospelChoice = { readonly value: number; readonly label: string };

export type GospelContent = {
  readonly day: DayView;
  readonly celebration: CelebrationName;
  /** Messe dont on lit l'évangile ; `null` si le moteur n'en donne aucune. */
  readonly massNumber: number | null;
  /** Vide s'il n'y a qu'une messe. */
  readonly choices: readonly GospelChoice[];
  /** Évangéliste ; `null` sans évangile à part. */
  readonly gravure: GravureName | null;
  /** Référence latine, « Luc 3:1-6 » ; `null` si le texte n'en a pas. */
  readonly reference: string | null;
  /** Vide : l'évangile est dans le texte continu du jour (Vendredi et Samedi saints). */
  readonly blocks: readonly DisplayBlock[];
};

export type GospelSources = {
  readonly engine: AppEngine;
  readonly data: CalendarData;
  readonly texts: TextLookup;
};

type GospelText = Pick<GospelContent, 'blocks' | 'gravure' | 'reference'>;

/** Un jour sans évangile à part. */
const NO_GOSPEL: GospelText = { blocks: [], gravure: null, reference: null };

function readText(
  { engine, texts }: GospelSources,
  date: string,
  massNumber: number,
  settings: DisplaySettings,
): GospelText {
  const gospel = readGospel(engine.mass(date, massNumber));
  if (gospel === null) return NO_GOSPEL;
  const reference = readGospelReference(gospel);
  const blocks = resolveTokens(gospel, createTokenResolver(texts), GOSPEL_CONTEXT);
  const part = { id: 'gospel', heading: null, isCanon: false, passages: [{ blocks, isProper: true }] };
  return {
    blocks: buildDisplayBlocks(part, settings),
    gravure: findGospelGravure(reference ?? '') ?? 'ev-mt',
    reference,
  };
}

const listChoices = (day: DayView): readonly GospelChoice[] =>
  day.masses.length < 2
    ? []
    : day.masses.map(({ massNumber }, index) => ({ value: massNumber, label: `Messe ${index + 1}` }));

/**
 * Évangile d'un jour.
 * @param askedMass Messe choisie ; `null` : celle que le moteur montre d'abord.
 * @throws si le jour ou la messe ne se calcule pas.
 */
export function describeGospel(
  sources: GospelSources,
  { date, askedMass }: { readonly date: string; readonly askedMass: number | null },
  settings: DisplaySettings,
): GospelContent {
  const day = describeDay(sources.engine, sources.data, date);
  const mass = selectMass(day, askedMass);
  const text =
    mass === null || mass.isFullText ? NO_GOSPEL : readText(sources, date, mass.massNumber, settings);
  return {
    day,
    celebration: nameCelebrationOf(day),
    massNumber: mass?.massNumber ?? null,
    choices: listChoices(day),
    ...text,
  };
}
