import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useAccessibilityFlag } from '../accessibility/use-accessibility-flag';
import { speechPort } from '../device/speech-port';
import { useSettings } from '../preferences/settings-context';
import type { PageScroll } from '../ui/page';
import { listeningPlayer } from './device-player';
import type { ListenedText, ListeningProblem, ListeningState } from './player';
import { usePageFollower } from './use-page-follower';
import { chooseVoice } from './voices';

/** L'écoute, vue d'une page. */
export type Listening = Pick<ListeningState, 'status' | 'readKey' | 'commands'> & {
  /** Vrai : cette page a un texte à écouter, et le téléphone une voix pour lui. */
  readonly canListen: boolean;
  /** Vrai : c'est cette page que la voix lit, ou qu'elle a mise en pause. */
  readonly isOpen: boolean;
  /** Vrai : d'autres chapitres suivent celui-ci. */
  readonly hasNext: boolean;
  readonly problem: ListeningProblem['kind'] | null;
  /** Vrai : la lecture part de ce qui est à l'écran ; faux : du début. */
  readonly startsHere: boolean;
  readonly start: () => void;
  readonly scroll: PageScroll;
  readonly follow: (y: number) => void;
};

/** Vrai si le téléphone a une voix latine. Demandé seulement pour un texte latin, et de nouveau au retour dans l'app. */
function useLatinVoice(isNeeded: boolean): boolean {
  const [hasVoice, setHasVoice] = useState(false);
  useEffect(() => {
    if (!isNeeded) return undefined;
    let isActive = true;
    const ask = async () => {
      const found = chooseVoice(await speechPort.listVoices(), 'la');
      if (isActive) setHasVoice(found !== null);
    };
    void ask();
    const { remove } = AppState.addEventListener('change', (state) => {
      if (state === 'active') void ask();
    });
    return () => {
      isActive = false;
      remove();
    };
  }, [isNeeded]);
  return isNeeded && hasVoice;
}

const hasWords = (text: ListenedText | null): boolean =>
  text !== null && (text.hasUnits ?? text.units.length > 0);

/** Donne au lecteur les réglages en cours. */
function useListeningOptions(hasScreenReader: boolean): void {
  const { listeningRate: rate, stopsAtChapterEnd } = useSettings().settings;
  useEffect(
    () => listeningPlayer.configure({ rate, stopsAtChapterEnd, hasScreenReader }),
    [rate, stopsAtChapterEnd, hasScreenReader],
  );
}

/**
 * Écoute du texte d'une page. Quitter la page arrête la voix ; le chapitre qu'elle attendait se lit dès qu'il s'ouvre.
 * @param text `null` : rien à lire ici.
 * @param findStart Clé de la première phrase à l'écran ; `null` : le début.
 */
export function useListening(text: ListenedText | null, findStart?: () => string | null): Listening {
  const state = useSyncExternalStore(listeningPlayer.subscribe, listeningPlayer.getState);
  const hasScreenReader = useAccessibilityFlag('screenReaderChanged', false);
  const hasLatinVoice = useLatinVoice(text?.language === 'la');
  const { scroll, follow } = usePageFollower(hasScreenReader);
  useListeningOptions(hasScreenReader);
  const latest = useRef(text);
  useEffect(() => void (latest.current = text));
  const id = text?.id;
  useFocusEffect(
    useCallback(() => {
      if (id === undefined) return undefined;
      if (latest.current !== null) listeningPlayer.offer(latest.current);
      return () => listeningPlayer.stop(id);
    }, [id]),
  );
  const isOpen = id !== undefined && state.textId === id;
  return {
    ...{ isOpen, scroll, follow },
    status: isOpen ? state.status : 'idle',
    readKey: isOpen ? state.readKey : null,
    commands: state.commands,
    canListen: hasWords(text) && (text?.language === 'fr' || hasLatinVoice),
    startsHere: findStart !== undefined,
    hasNext: text?.next != null,
    problem: state.problem?.textId === id ? (state.problem?.kind ?? null) : null,
    start: () => {
      if (text !== null) void listeningPlayer.start(text, findStart?.() ?? null);
    },
  };
}
