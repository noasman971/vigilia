/** Ce que l'app dit quand le coffre de l'examen et du cahier ne répond pas. Pur. */
export const DIARY_WORDS = {
  notKept: 'Votre téléphone n’a pas pu garder ce changement. L’app réessaiera.',
  notOpened: 'Votre examen et votre cahier ne s’ouvrent pas pour l’instant. Réessayez plus tard.',
  unreadableTitle: 'Examen et cahier illisibles',
  unreadable:
    'Ce téléphone ne peut plus lire votre examen, votre cahier ni la date de votre confession. ' +
    'Vous pouvez repartir de zéro ; le reste de l’app ne change pas.',
  later: 'Plus tard',
  startAgain: 'Repartir de zéro',
} as const;
