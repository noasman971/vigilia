/** Position du téléphone, pour chercher les églises d'autour et le diocèse où l'on est. `position-permission.ts` lit la permission, sans la demander. */
import {
  Accuracy,
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  hasServicesEnabledAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';

export type PositionAnswer =
  | { readonly status: 'found'; readonly lat: number; readonly lon: number }
  | { readonly status: 'refused' | 'unavailable' };

/** Une position de moins de cinq minutes, à un kilomètre près, suffit pour chercher une église ou un diocèse. */
const RECENT = { maxAge: 300_000, requiredAccuracy: 1000 } as const;
const PATIENCE_MS = 9000;
/**
 * Sans `mayShowUserSettingsDialog: false`, Android propose d'allumer la « précision de la position » : Google recevrait alors les
 * réseaux autour du téléphone. L'app promet que la position reste ici, et le GPS seul suffit.
 */
const ON_PHONE = { accuracy: Accuracy.Balanced, mayShowUserSettingsDialog: false } as const;

const giveUp = () => new Promise<null>((resolve) => setTimeout(() => resolve(null), PATIENCE_MS));

export async function findPosition(): Promise<PositionAnswer> {
  try {
    const { granted } = await requestForegroundPermissionsAsync();
    if (!granted) return { status: 'refused' };
    if (!(await hasServicesEnabledAsync())) return { status: 'unavailable' };
    const position =
      (await getLastKnownPositionAsync(RECENT)) ??
      (await Promise.race([getCurrentPositionAsync(ON_PHONE), giveUp()]));
    if (position === null) return { status: 'unavailable' };
    const { latitude, longitude } = position.coords;
    return { status: 'found', lat: latitude, lon: longitude };
  } catch (error) {
    console.warn('Position introuvable.', error);
    return { status: 'unavailable' };
  }
}
