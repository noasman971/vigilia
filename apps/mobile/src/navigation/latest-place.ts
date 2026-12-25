/** Ce que l'app rouvre au lancement : la messe ou le chapelet, le dernier quitté. Pur, le stockage en argument. */
import { forgetRosaryPlace, takeResumableRosaryPlace } from '../devotions/rosary-place.ts';
import { ROSARY_FORM } from '../devotions/rosary-steps.ts';
import { todayInPhoneTimeZone } from '../liturgy/day-view.ts';
import { forgetReadingPosition, forgetStalePosition } from '../preferences/reading-position.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { loadSettings } from '../preferences/stored-settings.ts';
import { findResumablePlace } from '../screens/mass/mass-place.ts';
import type { LaunchResume } from './launch-address.ts';

/**
 * Place à reprendre, la plus récente des deux. Les places périmées s'effacent au passage, même si rien ne se reprend :
 * elles ne serviraient plus. « Reprendre là où j'étais » sur « Non » : les deux s'oublient.
 *
 * Un chapelet encore au premier grain ne se rouvre pas de lui-même, comme une messe ouverte sans être lue.
 */
export function takeLatestPlace(store: PreferencesStore, now: Date): LaunchResume | null {
  if (!loadSettings(store).resumeReading) {
    forgetReadingPosition(store);
    forgetRosaryPlace(store);
    return null;
  }
  forgetStalePosition(store, todayInPhoneTimeZone(now), now.getTime());
  const mass = findResumablePlace(store, now);
  const rosary = takeResumableRosaryPlace(store, ROSARY_FORM, now.getTime());
  if (rosary !== null && rosary.step > 0 && rosary.savedAt > (mass?.savedAt ?? 0)) return { kind: 'rosary' };
  return mass === null ? null : { kind: 'mass', date: mass.date, massNumber: mass.massNumber };
}
