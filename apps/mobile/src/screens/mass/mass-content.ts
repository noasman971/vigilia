/** Contenu de l'écran de la messe, prêt à afficher, ou ce qui a empêché de le préparer. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { CalendarData } from '@vigilia/content-schema';
import { describeTaskFailure } from '../../content/failure-detail.ts';
import { describeDay } from '../../liturgy/day-view.ts';
import type { MassWords } from '../../companion/mass-words.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import type { AppSettings } from '../../preferences/settings.ts';
import { readPrefaceTitle } from '../../liturgy/preface-title.ts';
import { describeChants, describeMassHeading, type MassHeading } from './mass-heading.ts';
import { buildMassPage, type MassPage, type MassPageSettings } from './mass-page.ts';
import { selectMass, type FollowedMass } from './mass-request.ts';

export type ReadyMass = {
  readonly status: 'ready';
  readonly heading: MassHeading;
  readonly page: MassPage;
  /** La même page avec ses rubriques : les gestes et les notes s'y accrochent. `null` : la messe est en latin seul. */
  readonly companionAnchors: MassPage['blocks'] | null;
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
  /** Français, gestes et notes ; `null` : la messe est en latin. */
  readonly words?: MassWords | null;
};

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
  settings: MassPageSettings & Partial<Pick<AppSettings, 'language'>>,
): MassContent {
  let heading: MassHeading | null = null;
  try {
    heading = readHeading(sources, followed);
    const mass = sources.engine.ordinary(heading.date, heading.massNumber);
    // Les rubriques latines se cachent quand la bibliothèque les dit en français.
    const showRubrics = settings.showRubrics && (sources.words == null || settings.language === 'latin');
    const buildPage = () =>
      buildMassPage(mass, sources.texts, { ...settings, showRubrics }, followed.isToday);
    return {
      status: 'ready',
      heading: { ...heading, chants: describeChants(mass) },
      page: buildPage(),
      companionAnchors:
        sources.words == null
          ? null
          : buildMassPage(mass, sources.texts, { ...settings, showRubrics: true }, followed.isToday).blocks,
    };
  } catch (error) {
    console.warn('Messe non préparée.', error);
    return { status: 'failed', heading, detail: describeTaskFailure('Préparation de la messe', error) };
  }
}
