/** Choix d'une autre heure, ou d'un autre jour, depuis la page : la grille des heures, la ligne sous la date. */
import { createContext, useContext, type ReactNode } from 'react';
import { useNoteChosenPage } from '../../accessibility/chosen-page';
import { preferences } from '../../preferences/store';
import { findPlaceInHour, formatHourKey, type HourAddress } from './hour-place';

export type HourChoice = {
  /** Va à une heure. Celle qu'on quitte garde sa place tant qu'on n'a pas lu l'autre : une touche à côté ne la perd pas. */
  choose(address: HourAddress): void;
};

const HourChoiceContext = createContext<HourChoice | null>(null);

export function useHourChoice(): HourChoice {
  const choice = useContext(HourChoiceContext);
  if (choice === null) throw new Error('useHourChoice : HourChoiceProvider manque au-dessus de ce bloc.');
  return choice;
}

type HourChoiceProviderProps = {
  readonly shown: HourAddress;
  readonly onShow: (address: HourAddress) => void;
  readonly children: ReactNode;
};

/** À poser au-dessus de la page, qui change avec l'heure. */
export function HourChoiceProvider({ shown, onShow, children }: HourChoiceProviderProps) {
  const notePage = useNoteChosenPage();
  const choose = (address: HourAddress) => {
    // L'heure déjà montrée ne change rien : le lecteur d'écran reste sur son bouton.
    if (formatHourKey(address) === formatHourKey(shown)) return;
    if (findPlaceInHour(preferences, address, new Date()) === null) notePage(formatHourKey(address));
    onShow(address);
  };
  return <HourChoiceContext.Provider value={{ choose }}>{children}</HourChoiceContext.Provider>;
}
