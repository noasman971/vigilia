/** Ce que l'app dit quand le coffre de l'examen et du cahier ne répond pas. Pur. */
import type { DiaryTrouble } from '../../companion/diary-store.ts';
import type { VaultProtection } from '../../confession/vault-port.ts';

export const DIARY_WORDS = {
  retry: 'Réessayer',
  retried: 'Tout est gardé.',
  notRetried: 'Votre téléphone n’a pas répondu. Réessayez plus tard.',
  startAgain: 'Repartir de zéro',
  askStartAgain: 'Repartir de zéro ?',
  startAgainWarning: 'Ce que ce téléphone ne peut plus lire sera effacé pour de bon.',
  cancel: 'Annuler',
} as const;

/** Dit une fois par lancement, là où l'on écrit, si le téléphone n'a pas de vraie clé. `null` : rien à dire. */
export const PROTECTION_WORDS: Readonly<Record<VaultProtection, string | null>> = {
  phoneKey: null,
  trialOnly: 'Version d’essai : ces notes peuvent se perdre. N’y mettez rien de vrai.',
  missing: 'Sur ce téléphone, votre examen et votre cahier ne sont pas encore chiffrés.',
};

/** Dit en bas de l'écran, au moment où un changement n'est pas gardé. */
export const CHANGE_WORDS: Readonly<Record<DiaryTrouble, string>> = {
  notKept: 'Votre téléphone n’a pas pu garder ce changement. L’app réessaiera.',
  notOpened: 'Pas encore gardé : votre examen et votre cahier ne s’ouvrent pas.',
  newer: 'Pas gardé : mettez d’abord Vigilia à jour.',
  unreadable: 'Pas encore gardé : votre examen et votre cahier sont illisibles.',
  notErased: 'Pas encore gardé : l’effacement n’est pas fini.',
};

/** Dit en haut des écrans de l'examen et du cahier, tant que cela dure. */
export const TROUBLE_NOTICES: Readonly<
  Record<DiaryTrouble, { readonly title: string; readonly text: string }>
> = {
  notKept: {
    title: 'Pas encore gardé',
    text: 'Votre dernier changement n’est qu’à l’écran. Réessayez avant de fermer l’app.',
  },
  notOpened: {
    title: 'Examen et cahier fermés',
    text:
      'Ils ne s’ouvrent pas pour l’instant, et rien n’est effacé. Ce que vous ajoutez reste à l’écran : réessayez avant ' +
      'de fermer l’app.',
  },
  newer: {
    title: 'Vigilia n’est pas à jour',
    text:
      'Une version plus récente de l’app a écrit votre examen et votre cahier. Mettez l’app à jour pour les retrouver. ' +
      'Ce que vous ajoutez d’ici là ne sera pas gardé.',
  },
  unreadable: {
    title: 'Examen et cahier illisibles',
    text:
      'Ce téléphone n’arrive pas à lire votre examen, votre cahier ni la date de votre confession. Réessayez d’abord. Si ' +
      'rien ne change, vous pouvez repartir de zéro ; le reste de l’app ne change pas.',
  },
  notErased: {
    title: 'Effacement à finir',
    text:
      'Votre téléphone n’a pas fini d’effacer votre examen et votre cahier. L’app le reprendra à sa prochaine ouverture, ' +
      'ou maintenant si vous réessayez.',
  },
};

/** Ce que répond « Repartir de zéro ». Pas fini, l'écran reste fermé et le dit. */
export const START_AGAIN_ANSWERS = {
  erased: 'Vous repartez de zéro.',
  unchanged: 'Rien n’a changé : votre téléphone n’a pas répondu. Réessayez.',
  unfinished: 'L’effacement n’est pas fini. L’app le reprendra à sa prochaine ouverture.',
  restLeft: 'Vous repartez de zéro.',
} as const;
