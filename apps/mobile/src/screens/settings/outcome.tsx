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
  return {
    sentence,
    show: setSentence,
    /** Avant un nouvel essai : sans cela, le même résultat ne changerait rien, et ne s'entendrait pas. */
    forget() {
      held.current = null;
      setSentence(null);
    },
    hold(next: string) {
      held.current = next;
    },
    showHeld: () => setSentence(held.current),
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
