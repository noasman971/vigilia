/** Angélus ou *Regina cæli*, selon le jour (ADR 0012, lot D6). Pur. */
import { computeLiturgicalSeason, parseCivilDate } from '@vigilia/liturgy-engine';

/** Clé de l'Angélus dans la bibliothèque : la base ne l'a pas en entier (ADR 0012, point 1). */
export const ANGELUS_ID = 'angelus';
/** Clé du *Regina cæli* au catalogue. */
export const REGINA_CAELI_ID = 'regina-caeli';

/** Les deux prières qui se disent aux mêmes heures. */
export type AngelusChoice = typeof ANGELUS_ID | typeof REGINA_CAELI_ID;

/**
 * Prière du jour : le *Regina cæli* au temps pascal, du dimanche de Pâques au samedi après la Pentecôte, sinon
 * l'Angélus. Au jour, et non à l'heure : le soir du Samedi saint garde l'Angélus (ADR 0012, point 2, à valider).
 * @param date Jour, « 2027-03-28 ».
 */
export const chooseAngelus = (date: string): AngelusChoice =>
  computeLiturgicalSeason(parseCivilDate(date)).season === 'paschal' ? REGINA_CAELI_ID : ANGELUS_ID;
