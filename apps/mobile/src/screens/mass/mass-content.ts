/** Contenu de l'écran de la messe, prêt à afficher, ou ce qui a empêché de le préparer. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { CalendarData } from '@vigilia/content-schema';
import { describeDay } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readPrefaceTitle } from '../../liturgy/preface-title.ts';
import type { DisplaySettings } from '../../prayer-text/display-blocks.ts';
import { describeMassHeading, type MassHeading } from './mass-heading.ts';
import { buildMassPage, type MassPage } from './mass-page.ts';
import { selectMass, type FollowedMass } from './mass-request.ts';

export type ReadyMass = {
  readonly status: 'ready';
  readonly heading: MassHeading;
  readonly page: MassPage;
};

export type FailedMass = {
  readonly status: 'failed';
  /** Tête de la page, si le jour se calcule : on peut encore choisir une autre messe. */
  readonly heading: MassHeading | null;
  /** Texte technique de « Voir le détail ». */
  readonly detail: string;
};

export type MassContent = ReadyMass | FailedMass;

/** De quoi préparer une messe : le moteur et ce qu'il lit. */
export type MassSources = {
  readonly engine: AppEngine;
  readonly data: CalendarData;
  readonly texts: TextLookup;
};

const SHOWN_FRAMES = 6;

/**
 * Détail d'une panne : son genre et les fonctions en cours. Le message de l'erreur n'y est pas : il peut citer
 * une date ou un fichier du jour, et la feuille « Détail technique » promet de ne rien dire des prières.
 */
export function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) return 'Préparation de la messe : erreur sans nom.';
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s*at\s/.test(line));
  const calls = frames.slice(0, SHOWN_FRAMES).map((line) => line.trim());
  return [`Préparation de la messe : ${error.name}`, ...calls].join('\n');
}

function readHeading({ engine, data }: MassSources, { date, massNumber }: FollowedMass): MassHeading {
  const day = describeDay(engine, data, date);
  const mass = selectMass(day, massNumber);
  if (mass === null) throw new Error('Le moteur ne donne aucune messe pour ce jour.');
  return describeMassHeading(day, mass, readPrefaceTitle(engine.mass(date, mass.massNumber)));
}

/** Prépare la messe suivie. Ne lève pas d'erreur : l'écran dit la panne, le reste de l'app reste à portée. */
export function readMassContent(
  sources: MassSources,
  followed: FollowedMass,
  settings: DisplaySettings,
): MassContent {
  let heading: MassHeading | null = null;
  try {
    heading = readHeading(sources, followed);
    const mass = sources.engine.ordinary(heading.date, heading.massNumber);
    return { status: 'ready', heading, page: buildMassPage(mass, sources.texts, settings, followed.isToday) };
  } catch (error) {
    console.warn('Messe non préparée.', error);
    return { status: 'failed', heading, detail: describeFailure(error) };
  }
}
