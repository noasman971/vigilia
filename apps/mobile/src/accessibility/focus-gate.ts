/**
 * Passage du lecteur d'écran d'un endroit à l'autre, retenu tant qu'une feuille couvre la page : un ordre qui vise
 * une vue placée sous une fenêtre se perd. Pur : l'envoi arrive en argument.
 */
export type FocusGate<Target> = {
  /** Envoie le lecteur d'écran à une vue, tout de suite ou dès que la feuille est partie. */
  moveTo(target: Target): void;
  /** Retient les ordres ; seul le dernier compte. */
  hold(): void;
  /** Envoie l'ordre retenu, et laisse passer les suivants. */
  release(): void;
};

export function createFocusGate<Target extends object>(send: (target: Target) => void): FocusGate<Target> {
  let isHeld = false;
  let waiting: Target | null = null;
  return {
    moveTo(target) {
      if (isHeld) waiting = target;
      else send(target);
    },
    hold() {
      isHeld = true;
    },
    release() {
      const target = waiting;
      isHeld = false;
      waiting = null;
      if (target !== null) send(target);
    },
  };
}
