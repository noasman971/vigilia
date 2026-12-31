/**
 * Adresse électronique qui reçoit les erreurs signalées depuis l'app : dans les feuilles « Source », et dans la fiche d'une église.
 * Vide tant que le propriétaire n'en a pas choisi : les boutons le disent, et n'ouvrent rien. Rien d'autre à changer.
 */
export const REPORT_ADDRESS: string = '';

/** Réponse de l'app tant que le propriétaire n'a pas choisi d'adresse. */
export const NO_REPORT_ADDRESS = 'L’adresse reste à choisir.';

export type Report = { readonly subject: string; readonly body: string };

/** Courriel prêt à partir, dans l'app de courriel du téléphone : la personne le relit, et l'envoie elle-même. */
export const writeReportLink = (address: string, { subject, body }: Report): string =>
  `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
