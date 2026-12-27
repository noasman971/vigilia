/** Position du téléphone, demandée seulement par « Autour de moi ». Seul fichier qui touche `expo-location`. */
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

/** Une position de moins de cinq minutes, à un kilomètre près, suffit pour chercher une église. */
const RECENT = { maxAge: 300_000, requiredAccuracy: 1000 } as const;
const PATIENCE_MS = 9000;

const giveUp = () => new Promise<null>((resolve) => setTimeout(() => resolve(null), PATIENCE_MS));

export async function findPosition(): Promise<PositionAnswer> {
  try {
    const { granted } = await requestForegroundPermissionsAsync();
    if (!granted) return { status: 'refused' };
    if (!(await hasServicesEnabledAsync())) return { status: 'unavailable' };
    const position =
      (await getLastKnownPositionAsync(RECENT)) ??
      (await Promise.race([getCurrentPositionAsync({ accuracy: Accuracy.Balanced }), giveUp()]));
    if (position === null) return { status: 'unavailable' };
    const { latitude, longitude } = position.coords;
    return { status: 'found', lat: latitude, lon: longitude };
  } catch (error) {
    console.warn('Position introuvable.', error);
    return { status: 'unavailable' };
  }
}
