import { Alert, Platform } from 'react-native';

/** À valider par le propriétaire. */
export const POSITION_WORDS = {
  title: 'L’évêque du lieu',
  why: 'Au canon, le prêtre nomme l’évêque du diocèse. Avec votre position, Vigilia trouve ce diocèse. Elle reste sur ce téléphone.',
  accept: 'Continuer',
  decline: 'Non merci',
  declined: 'Votre diocèse se choisit dans Réglages, « Diocèse ».',
} as const;

/**
 * Avant la question du téléphone : pourquoi l'app veut la position. Faux si la personne ne veut pas. Android pose sa question sans
 * donner de raison ; celle de l'iPhone porte déjà la nôtre (`app.json`), et Apple ne veut pas d'un refus avant elle.
 */
export function explainPosition(): Promise<boolean> {
  if (Platform.OS !== 'android') return Promise.resolve(true);
  return new Promise((resolve) => {
    Alert.alert(
      POSITION_WORDS.title,
      POSITION_WORDS.why,
      [
        { text: POSITION_WORDS.decline, style: 'cancel', onPress: () => resolve(false) },
        { text: POSITION_WORDS.accept, onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}
