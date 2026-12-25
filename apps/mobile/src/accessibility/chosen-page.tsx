/**
 * Page qu'on vient de choisir dans celle qu'elle remplace : une autre messe du jour, les Complies de la veille. Elle
 * remplace tout, bouton touché compris : le lecteur d'écran perdrait sa place, et rien ne dirait ce qui est montré. Il
 * se pose donc sur le nouveau titre. Jamais à l'ouverture ni par un lien : personne n'a alors rien choisi ici.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';

type ChoiceMemory = {
  /** Note la page dont on touche le bouton. */
  readonly note: (page: string) => void;
  /** Vrai, une seule fois, si cette page est celle qu'on vient de choisir. */
  readonly take: (page: string) => boolean;
};

/** Le temps que la nouvelle page soit posée à l'écran : le lecteur d'écran ne trouve pas une vue absente. */
const PLACING_MS = 300;

function createMemory(): ChoiceMemory {
  let chosen: string | null = null;
  return {
    note: (page) => {
      chosen = page;
    },
    take: (page) => {
      const isChosen = chosen === page;
      chosen = null;
      return isChosen;
    },
  };
}

const ChosenPageContext = createContext<ChoiceMemory | null>(null);

/** À poser au-dessus de la page, qui change avec le choix. */
export function ChosenPageProvider({ children }: { readonly children: ReactNode }) {
  const [memory] = useState(createMemory);
  return <ChosenPageContext.Provider value={memory}>{children}</ChosenPageContext.Provider>;
}

function useMemory(): ChoiceMemory {
  const memory = useContext(ChosenPageContext);
  if (memory === null) throw new Error('ChosenPageProvider manque au-dessus de ce bloc.');
  return memory;
}

/**
 * À appeler quand on touche le bouton d'une autre page, avant de l'ouvrir. Pas si elle reprend là où on l'avait
 * laissée : aller au titre ferait perdre cette place.
 */
export const useNoteChosenPage = (): ((page: string) => void) => useMemory().note;

/** À poser sur le titre d'une page : le lecteur d'écran y va si on vient de la choisir. */
export function useFocusIfChosen(page: string): Ref<HostInstance> {
  const { take } = useMemory();
  const titleRef = useRef<HostInstance>(null);
  useEffect(() => {
    if (!take(page)) return;
    setTimeout(() => {
      if (titleRef.current !== null) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
    }, PLACING_MS);
  }, [take, page]);
  return titleRef;
}
