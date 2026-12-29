import { useDeferredValue, useEffect, useRef } from 'react';

/** Blocs montés d'abord : un écran et demi au moins, même en petit texte. */
export const FIRST_BLOCKS = 30;
/** Page montée d'un coup jusqu'à cette longueur. */
export const SHORT_PAGE_BLOCKS = 60;

type StagedPage = {
  /** Faux : seul le début de la page est monté. */
  readonly isWhole: boolean;
  /** Fait une commande (saut, flèche) tout de suite, ou dès que la page est entière. */
  readonly whenWhole: (command: () => void) => void;
};

/**
 * Montage en deux temps : le début de la page paraît d'abord, le reste suit en arrière-plan. Une messe a
 * environ 300 blocs, Matines autant, et le double aux jours les plus longs ; tous d'un coup, ils retarderaient la
 * première image.
 * @param startsWhole Page courte, ou place à reprendre : tout se monte d'un coup, sinon la place manquerait.
 */
export function useStagedPage(startsWhole: boolean): StagedPage {
  // React rend d'abord la valeur de départ, puis la vraie, sans bloquer les gestes.
  const isWhole = useDeferredValue(true, startsWhole);
  const waiting = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isWhole) return undefined;
    // Une image plus tard : la page entière est alors à l'écran, et le défilement peut y aller.
    const frame = requestAnimationFrame(() => {
      waiting.current?.();
      waiting.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [isWhole]);

  const whenWhole = (command: () => void) => {
    if (isWhole) command();
    else waiting.current = command;
  };
  return { isWhole, whenWhole };
}
