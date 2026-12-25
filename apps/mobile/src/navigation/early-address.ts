/**
 * Lien ouvert pendant le démarrage. Le routeur jette, sans le dire, une adresse venue avant la pile des écrans, que les
 * polices et la base font attendre (jusqu'à la fin de l'installation) : l'app s'ouvrait sur Aujourd'hui. L'adresse
 * est gardée ici, puis redite au routeur.
 *
 * L'écoute commence au chargement du module, le premier de l'app (`index.ts`). Avant cela, React Native jette lui-même
 * l'adresse : l'app n'y peut rien.
 */
import { DeviceEventEmitter, Linking } from 'react-native';
import { isAppRoot } from './launch-address';

let address: string | null = null;

const listening = Linking.addEventListener('url', ({ url }) => {
  // L'icône touchée une seconde fois ne mène nulle part : le lien d'avant reste.
  if (!isAppRoot(url)) address = url;
});

/** À appeler une fois la pile des écrans posée : le routeur reçoit l'adresse gardée, puis écoute seul. */
export function replayEarlyAddress(): void {
  listening.remove();
  const url = address;
  address = null;
  if (url !== null) DeviceEventEmitter.emit('url', { url });
}
