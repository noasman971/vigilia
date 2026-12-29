/** D'un favori gardé à sa ligne : son nom, son genre, son écran. Pur. */
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { Href } from 'expo-router';
import { findPrayer } from '../../devotions/prayer-catalogue.ts';
import { MYSTERY_SERIES } from '../../devotions/rosary-steps.ts';
import type { Favourite } from '../../personal/personal.ts';
import { findHour, formatHourAddress, nameHour } from '../office/hours.ts';
import { addressCompanionPrayer, ANGELUS_TITLE } from '../prayers/prayer-list.ts';
import { MERCY_NAME, SERIES_NAMES } from '../rosary/rosary-words.ts';

export type FavouriteRow = {
  readonly key: string;
  /** Le favori tel qu'il est gardé, pour l'ôter. */
  readonly favourite: Favourite;
  readonly title: string;
  readonly text: string;
  readonly href: Href;
};

type RowWords = Omit<FavouriteRow, 'key' | 'favourite'>;

/** Nom d'une prière de la bibliothèque, ou `null` si elle n'y est pas. */
export type NameCompanion = (id: string) => string | null;

/** Ce que l'app sait montrer en ce moment. */
export type FavouriteWords = {
  readonly nameCompanion: NameCompanion;
  /** Réglage « Mystères lumineux » : éteint, leur chapelet ne s'ouvre pas. */
  readonly showsLuminous: boolean;
};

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

function describeRosary(id: string, showsLuminous: boolean): RowWords | null {
  if (id === 'luminous' && !showsLuminous) return null;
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
  return { title, text: 'Prière', href: addressCompanionPrayer(id) };
}

function describe({ kind, id }: Favourite, words: FavouriteWords): RowWords | null {
  switch (kind) {
    case 'companion': {
      const title = words.nameCompanion(id);
      return title === null ? null : describeCompanion(id, title);
    }
    case 'prayer':
      return describePrayer(id);
    case 'hour':
      return describeHour(id);
    case 'angelus':
      return { title: ANGELUS_TITLE, text: 'Prière', href: '/angelus' };
    case 'rosary':
      return describeRosary(id, words.showsLuminous);
  }
}

/** Lignes des favoris, le plus récent en tête. Ce que l'app ne montre pas en ce moment se saute, sans s'effacer. */
export const listFavouriteRows = (
  favourites: readonly Favourite[],
  words: FavouriteWords,
): readonly FavouriteRow[] =>
  [...favourites].reverse().flatMap((favourite) => {
    const row = describe(favourite, words);
    return row === null ? [] : [{ key: `${favourite.kind} ${favourite.id}`, favourite, ...row }];
  });
