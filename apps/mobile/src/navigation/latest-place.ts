/** Ce que l'app rouvre au lancement : la messe, l'office ou le chapelet, le dernier quitté. Pur, le stockage en argument. */
import {
  forgetLuminousPlace,
  forgetRosaryPlace,
  takeResumableRosaryPlace,
} from '../devotions/rosary-place.ts';
import { todayInPhoneTimeZone } from '../liturgy/day-view.ts';
import { forgetHourPosition, takeResumableHour } from '../preferences/hour-position.ts';
import { forgetReadingPosition, forgetStalePosition } from '../preferences/reading-position.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { loadSettings } from '../preferences/stored-settings.ts';
import { findResumablePlace } from '../screens/mass/mass-place.ts';
import { findResumableHour } from '../screens/office/hour-place.ts';
import type { LaunchResume } from './launch-address.ts';

/** Ce qui peut se rouvrir, et quand on l'a quitté. */
type Candidate = { readonly savedAt: number; readonly resume: LaunchResume };

/**
 * Place à reprendre, la plus récente des trois. Les places périmées s'effacent au passage, même si rien ne se reprend :
 * elles ne serviraient plus. « Reprendre là où j'étais » sur « Non » : toutes s'oublient. « Mystères lumineux » éteint : une
 * place dans ces mystères aussi, sinon l'app rouvrirait seule le chapelet du jour, à la croix.
 *
 * Un chapelet encore au premier grain ne se rouvre pas de lui-même, comme une messe ouverte sans être lue.
 */
export function takeLatestPlace(store: PreferencesStore, now: Date): LaunchResume | null {
  const { resumeReading, showLuminousMysteries } = loadSettings(store);
  if (!resumeReading) {
    forgetReadingPosition(store);
    forgetHourPosition(store);
    forgetRosaryPlace(store);
    return null;
  }
  const today = todayInPhoneTimeZone(now);
  forgetStalePosition(store, today, now.getTime());
  takeResumableHour(store, today, now.getTime());
  if (!showLuminousMysteries) forgetLuminousPlace(store);
  const mass = findResumablePlace(store, now);
  const hour = findResumableHour(store, now);
  const rosary = takeResumableRosaryPlace(store, now.getTime());
  const candidates: (Candidate | null)[] = [
    mass && {
      savedAt: mass.savedAt,
      resume: { kind: 'mass', date: mass.date, massNumber: mass.massNumber },
    },
    hour && { savedAt: hour.savedAt, resume: { kind: 'office' } },
    rosary !== null && rosary.step > 0
      ? { savedAt: rosary.savedAt, resume: { kind: 'rosary', rosary: rosary.rosary } }
      : null,
  ];
  // À la même milliseconde, la première de la liste.
  const latest = candidates.reduce(
    (best, candidate) => (candidate !== null && candidate.savedAt > (best?.savedAt ?? 0) ? candidate : best),
    null,
  );
  return latest?.resume ?? null;
}
