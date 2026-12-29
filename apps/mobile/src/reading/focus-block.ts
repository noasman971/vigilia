import { AccessibilityInfo, type HostInstance } from 'react-native';
import { createFocusGate } from '../accessibility/focus-gate';

// Une image plus tard : le lecteur d'écran ne suit pas une vue encore hors de l'écran.
const gate = createFocusGate<HostInstance>((target) => {
  requestAnimationFrame(() => AccessibilityInfo.sendAccessibilityEvent(target, 'focus'));
});

/**
 * Porte le lecteur d'écran sur le bloc où l'on arrive ; sans effet s'il est éteint. Titre ou texte, un bloc est
 * une seule vue lisible (`PrayerBlock`), la première de son conteneur.
 */
export function focusBlock(content: HostInstance | null, index: number): void {
  const target = content?.children.item(index)?.firstElementChild;
  if (target) gate.moveTo(target as HostInstance);
}

/** À appeler avant un saut choisi dans une feuille : la page défile, le lecteur d'écran attend. */
export const holdBlockFocus = (): void => gate.hold();

/** À appeler une fois la feuille partie : le lecteur d'écran va au bloc où le saut a mené. */
export const releaseBlockFocus = (): void => gate.release();
