/**
 * Tables de la couleur liturgique (lot P14 ; ADR 0008, section 6.5 ; `docs/calendrier.md`, « Couleur
 * liturgique ») : exceptions du sanctoral (fichier → couleur et règle) et genre des communs (`C1` à
 * `C12`). Écrites d'après le Code (CR n. 117-132, à vérifier) ; aucune ligne de Divinum Officium n'est
 * portée : DO tire sa couleur du titre (`Main` l. 26-58).
 */
import type { LiturgicalColor } from './liturgical-color.ts';

/** Règles de la couleur que donnent ces tables (catalogue des règles, `color.*`). */
export type TableColorRuleId =
  | 'color.lords-feast'
  | 'color.passion-feast'
  | 'color.angels'
  | 'color.all-saints'
  | 'color.saints-not-martyrs'
  | 'color.named-white-feasts'
  | 'color.advent'
  | 'color.vigil'
  | 'color.apostles'
  | 'color.martyrs'
  | 'color.dead'
  | 'color.blessed-virgin';

/** Couleur d'une table, et sa règle. */
export type TableColor = { readonly color: LiturgicalColor; readonly ruleId: TableColorRuleId };

const white = (ruleId: TableColorRuleId): TableColor => ({ color: 'white', ruleId });
const red = (ruleId: TableColorRuleId): TableColor => ({ color: 'red', ruleId });
const violet = (ruleId: TableColorRuleId): TableColor => ({ color: 'violet', ruleId });

/**
 * Fêtes du calendrier de 1960 sans commun, ou dont le commun donnerait une autre couleur ou une autre
 * règle (relevé du 11 décembre 2026 : toutes les entrées de `calendar_entries` et leur `[Rank]`, office
 * et messe). Clé : fichier sans suffixe de messe (`m1` à `m3`). Les fêtes du temps de Noël (`12-25`,
 * `01-06`, `01-13` ; le Saint Nom est `Tempora/Nat2-0` en 1960) n'y sont pas : le temps de Noël
 * (n. 119a) leur donne le blanc, sans supposer de liste des fêtes du Seigneur (relecture de P14).
 */
export const COLOR_EXCEPTIONS: Readonly<Record<string, TableColor>> = {
  // Fêtes du Seigneur (n. 120a), marquées « Festum Domini » par DO à l'office et à la messe
  // (`10-DUr` hérite de `10-DU`) : fêtes du Seigneur sous les deux options de lordsFeastsList.
  'Sancti/08-06': white('color.lords-feast'),
  'Sancti/10-DUr': white('color.lords-feast'),
  // Mystères et instruments de la Passion (n. 124a).
  'Sancti/07-01': red('color.passion-feast'),
  'Sancti/09-14': red('color.passion-feast'),
  // Anges (n. 120c) ; `10-02` a le commun des confesseurs.
  'Sancti/03-24': white('color.angels'),
  'Sancti/09-29': white('color.angels'),
  'Sancti/10-02': white('color.angels'),
  'Sancti/10-24': white('color.angels'),
  // Toussaint (n. 120d) ; commun des martyrs.
  'Sancti/11-01': white('color.all-saints'),
  // Saints non martyrs sans commun (n. 120e).
  'Sancti/03-19': white('color.saints-not-martyrs'),
  'Sancti/05-01r': white('color.saints-not-martyrs'),
  // Fêtes nommées par le n. 120f (S. Jean a le commun des Apôtres, la Chaire celui des confesseurs).
  'Sancti/01-25r': white('color.named-white-feasts'),
  'Sancti/02-22': white('color.named-white-feasts'),
  'Sancti/06-24': white('color.named-white-feasts'),
  'Sancti/12-27': white('color.named-white-feasts'),
  // Vigile de Noël (n. 128a), aussi un dimanche (`12-24s`).
  'Sancti/12-24': violet('color.advent'),
  'Sancti/12-24s': violet('color.advent'),
  // Vigiles de IIe et IIIe classe hors du temps pascal (n. 128d).
  'Sancti/06-23': violet('color.vigil'),
  'Sancti/06-28r': violet('color.vigil'),
  'Sancti/08-09t': violet('color.vigil'),
  'Sancti/08-14': violet('color.vigil'),
};

/** Commun (`C2b-1`, `Commune/C10Pasc`) : numéro et lettres qui suivent. */
const COMMUNE_PATTERN = /(?:^|\/)C(\d+)([a-z]*)/iu;

/** Genre d'un commun : couleur et règle, ou `dedication` (décision `dedicationFeasts`). */
export type CommuneGenre = TableColor | 'dedication';

function readMartyrOrNot(suffix: string): TableColor {
  // C6a, C7a : vierges, saintes femmes non martyres ; sinon martyres.
  return suffix.startsWith('a') ? white('color.saints-not-martyrs') : red('color.martyrs');
}

/** Genre par numéro de commun. */
const GENRES_BY_NUMBER: Readonly<Record<number, (suffix: string) => CommuneGenre>> = {
  1: (suffix) => (suffix.startsWith('v') ? violet('color.vigil') : red('color.apostles')),
  2: () => red('color.martyrs'),
  3: () => red('color.martyrs'),
  4: () => white('color.saints-not-martyrs'),
  5: () => white('color.saints-not-martyrs'),
  6: readMartyrOrNot,
  7: readMartyrOrNot,
  8: () => 'dedication',
  9: () => ({ color: 'black', ruleId: 'color.dead' }),
  10: () => white('color.blessed-virgin'),
  11: () => white('color.blessed-virgin'),
  12: () => white('color.blessed-virgin'),
};

/**
 * Genre d'un commun, ou `null` si ce n'est pas un commun `C1` à `C12` (`Sancti/01-06`…).
 * @param commune Nom ou fichier du commun.
 */
export function readCommuneGenre(commune: string | null): CommuneGenre | null {
  const match = COMMUNE_PATTERN.exec(commune ?? '');
  if (match === null) return null;
  const genre = GENRES_BY_NUMBER[Number(match[1])];
  return genre === undefined ? null : genre(match[2]!.toLowerCase());
}
