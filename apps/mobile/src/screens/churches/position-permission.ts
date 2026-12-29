/** Où en est la permission de lire la position, sans la demander : `device/position-port.ts` la demande. */

/** `unasked` : le téléphone n'a encore jamais posé la question. */
export type PositionPermission = 'unasked' | 'granted' | 'refused';

export async function readPositionPermission(): Promise<PositionPermission> {
  try {
    // À la demande : rien ne charge la position tant que l'écran des églises n'est pas ouvert.
    const { getForegroundPermissionsAsync } = await import('expo-location');
    const { granted, status } = await getForegroundPermissionsAsync();
    if (granted) return 'granted';
    // Un premier refus laisse Android demander encore : c'est un non quand même, l'app n'insiste pas.
    return status === 'undetermined' ? 'unasked' : 'refused';
  } catch (error) {
    console.warn('Permission de position illisible.', error);
    return 'refused';
  }
}
