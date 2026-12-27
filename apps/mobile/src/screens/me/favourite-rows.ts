/** D'un favori gardé à sa ligne : son nom, son genre, son écran. Pur. */
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { Href } from 'expo-router';
import { findPrayer } from '../../devotions/prayer-catalogue.ts';
import { MYSTERY_SERIES } from '../../devotions/rosary-steps.ts';
import type { Favourite } from '../../personal/personal.ts';
import { findHour, formatHourAddress, nameHour } from '../office/hours.ts';
import { MERCY_NAME, SERIES_NAMES } from '../rosary/rosary-words.ts';

export type FavouriteRow = {
  readonly key: string;
  readonly title: string;
  readonly text: string;
  readonly href: Href;
};

type RowWords = Omit<FavouriteRow, 'key'>;

/** Nom d'une prière de la bibliothèque, ou `null` si elle n'y est pas. */
export type NameCompanion = (id: string) => string | null;
const NO_COMPANION: NameCompanion = () => null;

function describePrayer(id: string): RowWords | null {
  const prayer = findPrayer(id);
  return (
    prayer && { title: prayer.title, text: 'Prière', href: { pathname: '/priere/[id]', params: { id } } }
  );
}

function describeHour(id: string): RowWords | null {
  const hour = OFFICE_HOURS.find((known) => known === id) ?? findHour(id);
  if (hour === null) return null;
  const heure = formatHourAddress(hour);
  return { title: nameHour(hour), text: 'Office divin', href: { pathname: '/office', params: { heure } } };
}

function describeRosary(id: string): RowWords {
  if (id === 'mercy') {
    return {
      title: MERCY_NAME,
      text: 'Chapelet',
      href: { pathname: '/chapelet', params: { forme: 'mercy' } },
    };
  }
  const series = MYSTERY_SERIES.find((known) => known === id);
  if (series === undefined) return { title: 'Le chapelet', text: 'Chapelet', href: '/chapelet' };
  return {
    title: SERIES_NAMES[series],
    text: 'Chapelet',
    href: { pathname: '/chapelet', params: { serie: series } },
  };
}

/** Nom d'une prière du matin ou du soir gardée en favori. */
export const nameMoment = (id: string): string | null =>
  ({ 'moment/matin': 'Prière du matin', 'moment/soir': 'Prière du soir' })[id] ?? null;

/** Un favori de la bibliothèque : une prière, `moment/matin` ou `chapelet/douleurs`. */
function describeCompanion(id: string, title: string): RowWords {
  const [kind, key] = id.split('/');
  if (kind === 'chapelet' && key !== undefined) {
    return { title, text: 'Chapelet', href: { pathname: '/chapelet', params: { chapelet: key } } };
  }
  if (kind === 'moment' && key !== undefined) {
    return { title, text: 'Prière', href: { pathname: '/moment/[id]', params: { id: key } } };
  }
  return { title, text: 'Prière', href: { pathname: '/oraison/[id]', params: { id } } };
}

function describe({ kind, id }: Favourite, nameCompanion: NameCompanion): RowWords | null {
  switch (kind) {
    case 'companion': {
      const title = nameCompanion(id);
      return title === null ? null : describeCompanion(id, title);
    }
    case 'prayer':
      return describePrayer(id);
    case 'hour':
      return describeHour(id);
    case 'angelus':
      return { title: 'L’Angélus', text: 'Prière', href: '/angelus' };
    case 'rosary':
      return describeRosary(id);
  }
}

/** Lignes des favoris, le plus récent en tête. Une prière que cette version n'a pas se saute. */
export const listFavouriteRows = (
  favourites: readonly Favourite[],
  nameCompanion: NameCompanion = NO_COMPANION,
): readonly FavouriteRow[] =>
  [...favourites].reverse().flatMap((favourite) => {
    const words = describe(favourite, nameCompanion);
    return words === null ? [] : [{ key: `${favourite.kind} ${favourite.id}`, ...words }];
  });
