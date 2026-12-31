import { SlideInDown, SlideOutDown } from 'react-native-reanimated';

/** Le panneau monte du bas de l'écran, et y retourne plus vite. */
const PANEL = { arrives: 340, leaves: 220 } as const;

/** Mouvement du panneau d'un passage choisi. @param isMoving Faux : la personne préfère moins de mouvement. */
export const describePanelMove = (isMoving: boolean) => ({
  entering: isMoving ? SlideInDown.duration(PANEL.arrives) : undefined,
  exiting: isMoving ? SlideOutDown.duration(PANEL.leaves) : undefined,
});
