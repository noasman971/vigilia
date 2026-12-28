import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { listenToDiaryTrouble, openDiary, readDiaryProtection } from '../../companion/use-diary';
import { say } from '../../ui/brief-notice';
import { CHANGE_WORDS, PROTECTION_WORDS } from './diary-trouble-words';
import { removeBackupCopies } from './remove-backup-copies';

const NOTICE_MS = 6000;

/** Écrans où l'on écrit son examen ou son cahier. */
const PAGES = ['/examen', '/cahier'];
/** Une fois par lancement : le redire à chaque page lasserait. */
let isProtectionTold = false;

/**
 * Ouvre le coffre de l'examen et du cahier, réessaie au retour de l'app, et dit en bas de l'écran un changement qui n'est
 * pas gardé, où que l'on soit. Au retour, ôte aussi la copie en clair d'une sauvegarde envoyée. Ne dessine rien. Ce qui
 * dure se lit sur les écrans concernés (`DiaryNotice`) ; l'accueil, lui, se tait.
 */
export function DiaryKeeper() {
  const isWriting = PAGES.includes(usePathname());
  useEffect(() => {
    const forget = listenToDiaryTrouble((trouble) => say(CHANGE_WORDS[trouble], NOTICE_MS));
    void openDiary();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      removeBackupCopies();
      void openDiary();
    });
    return () => {
      forget();
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    const words = PROTECTION_WORDS[readDiaryProtection()];
    if (words === null || !isWriting || isProtectionTold) return;
    isProtectionTold = true;
    say(words, NOTICE_MS);
  }, [isWriting]);
  return null;
}
