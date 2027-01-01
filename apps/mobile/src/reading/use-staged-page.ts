import { startTransition, useEffect, useRef, useState } from 'react';
import type { Stages } from './page-stages';

type StagedPage = {
  /** Blocs à monter, depuis le haut ; `Infinity` : tous. */
  readonly shownCount: number;
  /** Faux : seul le début de la page est monté. */
  readonly isWhole: boolean;
  /** Fait une commande (saut, flèche) tout de suite, ou dès que la page est entière. */
  readonly whenWhole: (command: () => void) => void;
};

/**
 * Montage par étapes : le début de la page paraît d'abord, le reste s'ajoute par morceaux, un par image. Une messe a environ
 * 300 blocs, Matines autant, et le double aux jours les plus longs ; tous d'un coup, ils retarderaient la première image, et
 * figeraient la page sous le doigt le temps de les créer.
 * @param plan Étapes, lues une seule fois. Pour une place à reprendre, la première va jusqu'à elle.
 */
export function useStagedPage(plan: () => Stages): StagedPage {
  const [stages] = useState(plan);
  const [stage, setStage] = useState(0);
  const isWhole = stage >= stages.length;
  const waiting = useRef<(() => void) | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!isWhole) {
        // Une étape à la fois, sans bloquer les gestes : la suivante attend que celle-ci soit à l'écran.
        startTransition(() => setStage(stage + 1));
        return;
      }
      // Une image plus tard : la page entière est alors à l'écran, et le défilement peut y aller.
      waiting.current?.();
      waiting.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [isWhole, stage]);

  const whenWhole = (command: () => void) => {
    if (isWhole) command();
    else waiting.current = command;
  };
  return { shownCount: stages[stage] ?? Infinity, isWhole, whenWhole };
}
