/**
 * Place dans le chapelet, pour reprendre après une interruption (ADR 0012, section 4.3). Pur, le stockage en
 * argument.
 *
 * Une seule place, et rien d'autre : ni total, ni chapelet fini, ni jour prié. Dès qu'elle ne sert plus, elle
 * s'efface, car elle dit quelque chose d'une pratique religieuse.
 */
import { isStillResumable } from '../preferences/reading-position.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { readStoredJson, writeStoredJson } from '../preferences/stored-json.ts';
import { MARIAN } from './rosary-forms.ts';
import { MYSTERY_SERIES, type MysterySeries } from './rosary-steps.ts';

export type RosaryPlace = {
  /** Clé du chapelet : `rosaire`, `misericorde`… */
  readonly rosary: string;
  /** Série de mystères ; sans objet hors du Rosaire. */
  readonly series: MysterySeries;
  /** Rang du pas en cours, à partir de 0. */
  readonly step: number;
  /**
   * Grain allumé, et nombre de pas de ce chapelet : un rang ne vaut que dans la forme où il a été gardé. Rouvert dans une
   * autre forme, le chapelet reprend au même grain. Absents d'une place plus ancienne.
   */
  readonly bead?: number;
  readonly stepCount?: number;
  /** Heure de l'enregistrement, en millisecondes (`Date.now()`). Aucun jour exigé : un chapelet passe minuit. */
  readonly savedAt: number;
};

const ROSARY_PLACE_KEY = 'rosary-place.v1';

const isMysterySeries = (value: unknown): value is MysterySeries =>
  MYSTERY_SERIES.some((series) => series === value);

const isRank = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** Place lue depuis un enregistrement de forme inconnue, ou `null` si un champ ne convient pas. */
export function parseRosaryPlace(stored: unknown): RosaryPlace | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { rosary, series, step, bead, stepCount, savedAt } = stored as Readonly<Record<string, unknown>>;
  if (typeof rosary !== 'string' || rosary === '' || !isMysterySeries(series)) return null;
  if (!isRank(step)) return null;
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null;
  return {
    ...{ rosary, series, step, savedAt },
    ...(isRank(bead) && isRank(stepCount) && { bead, stepCount }),
  };
}

/** Garde la place, tout de suite et à chaque grain : une app que le téléphone arrête ne prévient pas. */
export function saveRosaryPlace(store: PreferencesStore, place: RosaryPlace): void {
  writeStoredJson(store, ROSARY_PLACE_KEY, place);
}

/** Oublie la place : à la fin, à « Recommencer », ou quand la reprise est coupée. Un échec est noté, sans plus. */
export function forgetRosaryPlace(store: PreferencesStore): void {
  try {
    store.remove(ROSARY_PLACE_KEY);
  } catch (error) {
    console.warn('Place non effacée.', error);
  }
}

/** Oublie une place dans les mystères lumineux : le réglage est éteint, l'app ne les montre plus. */
export function forgetLuminousPlace(store: PreferencesStore): void {
  const place = parseRosaryPlace(readStoredJson(store, ROSARY_PLACE_KEY));
  if (place?.rosary === MARIAN && place.series === 'luminous') forgetRosaryPlace(store);
}

/**
 * Place à reprendre, quittée depuis moins de trois heures. L'écran vérifie que ce chapelet a encore ce pas.
 *
 * Une place qui ne servira plus est effacée au passage : trop ancienne, abîmée, ou dans le futur (horloge changée).
 * @param now Heure courante, en millisecondes.
 * @returns `null` s'il n'y a rien à reprendre.
 */
export function takeResumableRosaryPlace(store: PreferencesStore, now: number): RosaryPlace | null {
  const place = parseRosaryPlace(readStoredJson(store, ROSARY_PLACE_KEY));
  if (place !== null && isStillResumable(place.savedAt, now)) return place;
  forgetRosaryPlace(store);
  return null;
}
