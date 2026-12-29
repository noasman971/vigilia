/** Contenu de l'écran d'une heure, prêt à afficher, ou ce qui a empêché de le préparer. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { CalendarData } from '@vigilia/content-schema';
import { describeTaskFailure } from '../../content/failure-detail.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import type { DisplaySettings } from '../../prayer-text/display-blocks.ts';
import { announceHour, describeHourHeading, type HourHeading } from './hour-heading.ts';
import { buildHourPage, type HourPage } from './hour-page.ts';
import type { HourAddress } from './hour-place.ts';

export type ReadyHour = {
  readonly status: 'ready';
  readonly heading: HourHeading;
  readonly page: HourPage;
};

export type FailedHour = {
  readonly status: 'failed';
  readonly heading: HourHeading;
  /** Texte technique de « Voir le détail ». */
  readonly detail: string;
};

export type HourContent = ReadyHour | FailedHour;

/** De quoi préparer une heure : le moteur et ce qu'il lit. */
export type HourSources = {
  readonly engine: Pick<AppEngine, 'day' | 'hour' | 'littleOfficeHour' | 'hourOffice'>;
  readonly data: CalendarData;
  readonly texts: TextLookup;
};

/** Prépare une heure. Ne lève pas d'erreur : l'écran dit la panne, le reste de l'app reste à portée. */
export function readHourContent(
  { engine, data, texts }: HourSources,
  address: HourAddress,
  settings: DisplaySettings,
): HourContent {
  try {
    const { date, hour, book } = address;
    const composed = book === 'little-office' ? engine.littleOfficeHour(date, hour) : engine.hour(date, hour);
    return {
      status: 'ready',
      heading: describeHourHeading({ engine, data }, address, composed),
      page: buildHourPage(composed, hour, texts, settings),
    };
  } catch (error) {
    console.warn('Heure non préparée.', error);
    return {
      status: 'failed',
      heading: announceHour(address),
      detail: describeTaskFailure('Préparation de l’heure', error),
    };
  }
}
