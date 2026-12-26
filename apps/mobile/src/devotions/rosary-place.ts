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
import { ROSARY_FORMS, type RosaryFormId } from './rosary-forms.ts';
import { MYSTERY_SERIES, ROSARY_STEPS, type MysterySeries } from './rosary-steps.ts';

export type RosaryPlace = {
  /** Forme du chapelet : le rang d'un pas ne vaut que pour elle. */
  readonly form: RosaryFormId;
  /** Série de mystères ; sans objet pour la Miséricorde. */
  readonly series: MysterySeries;
  /** Rang du pas en cours, à partir de 0. */
  readonly step: number;
  /** Heure de l'enregistrement, en millisecondes (`Date.now()`). Aucun jour exigé : un chapelet passe minuit. */
  readonly savedAt: number;
};

const ROSARY_PLACE_KEY = 'rosary-place.v1';

const isMysterySeries = (value: unknown): value is MysterySeries =>
  MYSTERY_SERIES.some((series) => series === value);

const isRosaryForm = (value: unknown): value is RosaryFormId =>
  typeof value === 'string' && Object.hasOwn(ROSARY_FORMS, value);

/** Place lue depuis un enregistrement de forme inconnue, ou `null` si un champ ne convient pas. */
export function parseRosaryPlace(stored: unknown): RosaryPlace | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { form, series, step, savedAt } = stored as Readonly<Record<string, unknown>>;
  if (!isRosaryForm(form) || !isMysterySeries(series)) return null;
  if (typeof step !== 'number' || !Number.isInteger(step) || step < 0) return null;
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null;
  return { form, series, step, savedAt };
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

/**
 * Place à reprendre : une forme proposée, un pas qu'elle a, quittée depuis moins de trois heures.
 *
 * Une place gardée qui ne convient pas est effacée au passage, car elle ne servira plus : trop ancienne, d'une autre
 * forme, abîmée, ou dans le futur (horloge changée).
 * @param forms Formes que l'app propose aujourd'hui.
 * @param now Heure courante, en millisecondes.
 * @returns `null` s'il n'y a rien à reprendre.
 */
export function takeResumableRosaryPlace(
  store: PreferencesStore,
  forms: readonly RosaryFormId[],
  now: number,
): RosaryPlace | null {
  const place = parseRosaryPlace(readStoredJson(store, ROSARY_PLACE_KEY));
  const isResumable =
    place !== null &&
    forms.includes(place.form) &&
    place.step < ROSARY_STEPS[place.form].length &&
    isStillResumable(place.savedAt, now);
  if (isResumable) return place;
  forgetRosaryPlace(store);
  return null;
}
