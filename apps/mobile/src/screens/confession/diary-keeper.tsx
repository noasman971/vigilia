import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import type { DiaryTrouble } from '../../companion/diary-store';
import { eraseDiary, listenToDiaryTrouble, openDiary, useDiaryTrouble } from '../../companion/use-diary';
import { say } from '../../ui/brief-notice';
import { DIARY_WORDS } from './diary-trouble-words';

const NOTICE_MS = 6000;

/** Écrans vides si le coffre ne s'ouvre pas : ils le disent. L'accueil, lui, se tait. */
const PAGES = ['/confession', '/examen', '/examen/liste', '/cahier'];

const startAgain = () => void eraseDiary();

function tell(trouble: DiaryTrouble) {
  if (trouble !== 'unreadable') return say(DIARY_WORDS[trouble], NOTICE_MS);
  Alert.alert(DIARY_WORDS.unreadableTitle, DIARY_WORDS.unreadable, [
    { text: DIARY_WORDS.later, style: 'cancel' },
    { text: DIARY_WORDS.startAgain, style: 'destructive', onPress: startAgain },
  ]);
}

/** Ouvre le coffre de l'examen et du cahier, réessaie au retour de l'app, et dit ce qui a échoué. Ne dessine rien. */
export function DiaryKeeper() {
  const trouble = useDiaryTrouble();
  const isHere = PAGES.includes(usePathname());
  useEffect(() => {
    const forget = listenToDiaryTrouble(tell);
    void openDiary();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void openDiary();
    });
    return () => {
      forget();
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    if (isHere && trouble !== null) tell(trouble);
  }, [isHere, trouble]);
  return null;
}
