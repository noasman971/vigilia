import { useRef, useState } from 'react';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';

/**
 * Résultat d'un geste, dit à l'écran et au lecteur d'écran. Quand une feuille confirme le geste, `hold` le retient et
 * `showHeld` le montre une fois la feuille partie : dite sous sa fenêtre, la phrase se perdrait.
 */
export function useOutcome() {
  const [sentence, setSentence] = useState<string | null>(null);
  const held = useRef<string | null>(null);
  const isSheetGone = useRef(false);
  return {
    sentence,
    show: setSentence,
    /** Avant un nouvel essai : sans cela, le même résultat ne changerait rien, et ne s'entendrait pas. */
    forget() {
      held.current = null;
      isSheetGone.current = false;
      setSentence(null);
    },
    /** Un geste plus long que la feuille se dit dès qu'il est fini. */
    hold(next: string) {
      held.current = next;
      if (isSheetGone.current) setSentence(next);
    },
    showHeld() {
      isSheetGone.current = true;
      setSentence(held.current);
    },
  };
}

export function Outcome({ sentence }: { readonly sentence: string | null }) {
  return (
    <SpokenStatus sentence={sentence}>
      {sentence !== null && (
        <AppText type="small" style={{ paddingBottom: SPACE[4] }}>
          {sentence}
        </AppText>
      )}
    </SpokenStatus>
  );
}
