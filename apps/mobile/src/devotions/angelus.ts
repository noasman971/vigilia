/** Angélus ou *Regina cæli*, selon le jour (ADR 0012, lot D6). Pur. */
import { computeLiturgicalSeason, parseCivilDate } from '@vigilia/liturgy-engine';
import { getPrayer, type Prayer } from './prayer-catalogue.ts';

/** Les deux prières qui se disent aux mêmes heures. */
export type AngelusChoice = 'angelus' | 'regina-caeli';

/**
 * Prière du jour : le *Regina cæli* au temps pascal, du dimanche de Pâques au samedi après la Pentecôte, sinon
 * l'Angélus. Au jour, et non à l'heure : le soir du Samedi saint garde l'Angélus (ADR 0012, point 2, à valider).
 * @param date Jour, « 2027-03-28 ».
 */
export const chooseAngelus = (date: string): AngelusChoice =>
  computeLiturgicalSeason(parseCivilDate(date)).season === 'paschal' ? 'regina-caeli' : 'angelus';

/** Texte d'une des deux prières ; `null` pour l'Angélus, que la base n'a pas en entier (ADR 0012, point 1). */
export const findAngelusPrayer = (choice: AngelusChoice): Prayer | null =>
  choice === 'regina-caeli' ? getPrayer('regina-caeli') : null;
