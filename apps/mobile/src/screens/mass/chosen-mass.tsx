/**
 * Messe qu'on vient de choisir dans « Messes de ce jour ». Sa page remplace toute l'autre, bouton touché
 * compris : le lecteur d'écran perdrait sa place, et rien ne dirait quelle messe est montrée. Il se pose donc
 * sur le nouveau titre. Jamais à l'ouverture ni par un lien : personne n'a alors rien choisi ici. Ni quand la
 * messe choisie reprend là où on l'avait laissée : aller au titre ferait perdre cette place.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';
import { preferences } from '../../preferences/store';
import { findPlaceInMass, type MassAddress } from './mass-place';

type MassChoiceMemory = {
  /** Note la messe dont on touche le bouton. */
  readonly note: (mass: MassAddress) => void;
  /** Vrai, une seule fois, si cette messe est celle qu'on vient de choisir. */
  readonly take: (mass: MassAddress) => boolean;
};

/** Le temps que la nouvelle page soit posée à l'écran : le lecteur d'écran ne trouve pas une vue absente. */
const PLACING_MS = 300;

function createMemory(): MassChoiceMemory {
  let chosen: MassAddress | null = null;
  return {
    note: (mass) => {
      chosen = mass;
    },
    take: ({ date, massNumber }) => {
      const isChosen = chosen?.date === date && chosen.massNumber === massNumber;
      chosen = null;
      return isChosen;
    },
  };
}

const ChosenMassContext = createContext<MassChoiceMemory | null>(null);

/** À poser au-dessus de la page d'une messe, qui change avec elle. */
export function ChosenMassProvider({ children }: { readonly children: ReactNode }) {
  const [memory] = useState(createMemory);
  return <ChosenMassContext.Provider value={memory}>{children}</ChosenMassContext.Provider>;
}

function useMemory(): MassChoiceMemory {
  const memory = useContext(ChosenMassContext);
  if (memory === null) throw new Error('ChosenMassProvider manque au-dessus de ce bloc.');
  return memory;
}

/** À appeler quand on touche le bouton d'une autre messe, avant de l'ouvrir. */
export function useNoteChosenMass(): (mass: MassAddress) => void {
  const { note } = useMemory();
  return (mass) => {
    const opensAtTop = findPlaceInMass(preferences, mass, new Date()) === null;
    if (opensAtTop) note(mass);
  };
}

/** À poser sur le titre d'une messe : le lecteur d'écran y va si on vient de la choisir. */
export function useFocusIfChosen({ date, massNumber }: MassAddress): Ref<HostInstance> {
  const { take } = useMemory();
  const titleRef = useRef<HostInstance>(null);
  useEffect(() => {
    if (!take({ date, massNumber })) return;
    setTimeout(() => {
      if (titleRef.current !== null) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
    }, PLACING_MS);
  }, [take, date, massNumber]);
  return titleRef;
}
