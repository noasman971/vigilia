// Ce que les prières et la fin des psaumes lisent du jour, d'après horas.pl de Divinum Officium
// (`Septuagesima_vesp` l. 214-222, `triduum_gloria_omitted` l. 224-236, `adjust_refs` l. 311-318,
// `alleluia_required` l. 736-743), horasscripts.pl (`Gloria2` l. 103-108) et webdia.pl (l. 683-684) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Contexte des psaumes et des prières de l'office (lot L5) : une part de `HourContext`, la seule qu'ils lisent.
 * Un `HourContext` convient tel quel.
 *
 * Chaque question sur le temps liturgique (alléluia ajouté, alléluia ôté, Gloria omis) est ici une fonction, sur
 * la semaine que nomme DO (`week`) et le côté de l'office. Règles : `docs/office.md`, sections 4.3 et 4.4.
 */
import type { TextReader } from '../../text/text-resolution.ts';
import type { ConcurrentOffice, HourOfficeBase, OfficeRule } from '../office-types.ts';

/** Office d'une heure, vu par ses psaumes et ses prières. */
export type PrayerOffice = Pick<HourOfficeBase, 'hour' | 'side' | 'dayOfWeek' | 'week' | 'file'> &
  (
    | { readonly kind: 'day'; readonly concurrent: Pick<ConcurrentOffice, 'file'> | null }
    | { readonly kind: 'little-office' }
  );

/** Contexte des psaumes et des prières : office, règle de l'office, lecteur de textes. */
export type PrayerContext = {
  readonly office: PrayerOffice;
  readonly rules: { readonly office: Pick<OfficeRule, 'hasRequiemInsteadOfGloria'> };
  readonly reader: TextReader;
};

/**
 * Vêpres du samedi qui précède la Septuagésime, qu'elles soient du dimanche ou du samedi (`Septuagesima_vesp`) :
 * « Allelúja » s'y dit encore, deux fois au *Benedicámus Dómino*. Complies disent déjà « Laus tibi ».
 * @param office Office de l'heure.
 */
export function isVespersBeforeSeptuagesima(office: PrayerOffice): boolean {
  if (office.dayOfWeek !== 6 || office.hour !== 'vespers') return false;
  if (office.side === 1) return office.week === 'Quadp1';
  const concurrentFile = office.kind === 'day' ? office.concurrent?.file : undefined;
  return office.side === 3 && concurrentFile === 'Tempora/Quadp1-0';
}

/** Vrai de la Septuagésime au Samedi saint, d'après le nom de la semaine (`Quadp1` à `Quadp3`, `Quad1` à `Quad6`). */
const isFromSeptuagesima = (week: string): boolean => /^Quad/.test(week);

/** Vrai du Ier dimanche de la Passion au Samedi saint. */
const isInPassiontide = (week: string): boolean => /^Quad[56]/.test(week);

/**
 * Vrai si « Allelúja » s'ajoute à la fin des antiennes et des versets (CR n. 195, 206, à vérifier) : temps
 * pascal, sauf au Petit Office. L'autre exception de DO, l'office votif des défunts, est hors de la phase.
 * @param office Office de l'heure.
 */
export function isAlleluiaAdded(office: PrayerOffice): boolean {
  return office.kind === 'day' && office.week.startsWith('Pasc');
}

/**
 * Vrai si tout « Allelúja » est ôté (CR n. 195, à vérifier) : de la Septuagésime au Vendredi saint, sauf aux
 * Vêpres de la veille. Le Samedi saint garde ce que son office écrit.
 *
 * DO veut la même chose (`Quad6-[0-5]`), mais compare à un nom de semaine sans jour (`Quad6`) : la Semaine
 * sainte lui échappe. Sans effet en 2026 : ces jours n'ont aucun « Allelúja » à ôter.
 * @param office Office de l'heure.
 */
export function isAlleluiaOmitted(office: PrayerOffice): boolean {
  if (!isFromSeptuagesima(office.week) || isVespersBeforeSeptuagesima(office)) return false;
  return office.week !== 'Quad6' || office.dayOfWeek < 6 || office.side === 1;
}

/**
 * Vrai si « Laus tibi, Dómine » remplace « Allelúja » au début d'une heure (`Alleluia`, `hs` l. 73-79).
 * @param office Office de l'heure.
 */
export function isLausTibiSaid(office: PrayerOffice): boolean {
  return isFromSeptuagesima(office.week) && !isVespersBeforeSeptuagesima(office);
}

/**
 * Vrai si aucun *Glória Patri* ne finit les psaumes (CR n. 201, à vérifier) : du Jeudi au Samedi saint, sauf
 * aux Ires Vêpres de Pâques.
 * @param office Office de l'heure.
 */
export function isPsalmGloriaOmitted(office: PrayerOffice): boolean {
  return office.week === 'Quad6' && office.dayOfWeek > 3 && office.side !== 1;
}

/**
 * Vrai si les répons n'ont pas de *Glória Patri* (CR n. 230 et 245, à vérifier) : office du temps, au temps de
 * la Passion. Le mot de règle « Gloria responsory » de `Tempora/Quad5-5` n'est jamais atteint en 1960
 * (`docs/office.md`, section 11.5).
 * @param office Office de l'heure.
 */
export function isResponsoryGloriaOmitted(office: PrayerOffice): boolean {
  return isInPassiontide(office.week) && !office.file.startsWith('Sancti/');
}

/**
 * Vrai si l'invitatoire n'a pas de *Glória Patri*. L'appel « &Gloria2 » n'est écrit que pour l'office du temps
 * (`sm` l. 106-113).
 * @param office Office de l'heure.
 */
export function isInvitatoryGloriaOmitted(office: PrayerOffice): boolean {
  return isInPassiontide(office.week);
}
