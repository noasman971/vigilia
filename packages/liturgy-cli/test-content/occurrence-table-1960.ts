// Tableau d'occurrence de 1960 (OCC), transcrit pour le test du lot P10 (réponse R3 du propriétaire ;
// ADR 0008, sections 4.6 et 5.6). Données de test : le moteur ne les lit pas.
//
// Provenance :
// - images de l'aide de Divinum Officium, lues dans la copie locale (rien n'a été téléchargé) :
//   `.cache/divinum-officium/web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` (606 × 653,
//   sha256:5ad9c5bb4ee0aae1cbbe0c0febe1e503eea7ceaa0bc9da7ce64d51ff0088c618) et `.gif` (520 × 560,
//   sha256:99e29cda1090ceee0ca31d56145ff0ef89f9a6e4e7390ce240eb1d84122c26f7) ; les deux concordent ;
// - commit de Divinum Officium : 12159e7156102b5c1aad29c612beab281ea96ec5 ;
// - transcription : 10 décembre 2026, par l'agent du lot P10, case par case.
//
// **À vérifier** : relecture humaine de la transcription demandée au propriétaire. Une case illisible
// n'est pas devinée. Cases illisibles : aucune. En-têtes : le début de l'en-tête de la colonne 1 est
// coupé dans les deux images (on lit « …and day within 2nd class octave ») ; les en-têtes des colonnes
// 2 à 16 commencent par un guillemet de répétition (« " »), dont le sens n'est pas établi (sans doute la
// partie coupée de l'en-tête de la colonne 1). Les libellés sont recopiés tels quels (anglais de l'image).

/** Lignes (célébration « 1st » de la légende), de haut en bas. */
export const OCCURRENCE_ROWS = [
  'Universal 1st cl. feast',
  'Particular 1st cl. feast',
  'Universal 2nd cl. feast',
  'Particular 2nd cl. feast',
  'Universal 3rd cl. feast',
  'Particular 3rd cl. feast',
  '2nd cl. vigil',
  '3rd cl. vigil',
] as const;

/** Colonnes (célébration « 2nd » de la légende), de gauche à droite. La 1re est coupée (voir plus haut). */
export const OCCURRENCE_COLUMNS = [
  '…and day within 2nd class octave',
  'day within 1st class octave',
  'particular 3rd class feast',
  'universal 3rd class feast',
  'particular 2nd class feast',
  'universal 2nd class feast',
  'particular 1st class feast',
  'universal 1st class feast',
  '2nd class vigil',
  '1st class vigil',
  '3rd class feria of Lent and Passiontide',
  '3rd class feria of Advent',
  '2nd class feria',
  '1st class feria',
  '2nd class Sunday',
  '1st class Sunday',
] as const;

/** Codes, ligne par ligne (16 colonnes chacune). */
export const OCCURRENCE_CODES: readonly (readonly number[])[] = [
  [0, 7, 1, 1, 1, 1, 6, 8, 1, 7, 3, 3, 3, 7, 3, 7],
  [3, 7, 1, 1, 1, 1, 8, 7, 1, 7, 3, 3, 3, 7, 3, 7],
  [3, 2, 4, 4, 4, 0, 2, 2, 4, 2, 3, 3, 3, 2, 5, 2],
  [0, 2, 4, 4, 9, 5, 2, 2, 4, 2, 3, 3, 5, 2, 5, 2],
  [0, 2, 5, 0, 5, 5, 2, 2, 5, 2, 5, 3, 5, 2, 2, 2],
  [0, 2, 9, 4, 5, 5, 2, 2, 5, 2, 5, 3, 5, 2, 2, 2],
  [0, 0, 4, 4, 5, 5, 2, 2, 0, 0, 0, 0, 0, 0, 2, 0],
  [0, 0, 5, 0, 5, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0],
];

/**
 * Légende de l'image (codes 1 à 9), en paraphrase française. Le code 0 n'est pas dans la légende : son
 * sens (« pas d'occurrence prévue ») est **supposé**. Le test le rencontre pourtant (13 janvier un
 * dimanche, 4 jours en 2020-2050).
 */
export const OCCURRENCE_LEGEND: Readonly<Record<number, string>> = {
  0: 'pas d’occurrence prévue (supposé : absent de la légende)',
  1: 'office de la ligne, rien de la colonne',
  2: 'office de la colonne, rien de la ligne',
  3: 'office de la ligne, mémoire de la colonne à Laudes et à Vêpres',
  4: 'office de la ligne, mémoire de la colonne à Laudes',
  5: 'office de la colonne, mémoire de la ligne à Laudes',
  6: 'office de la ligne, transfert de la colonne',
  7: 'office de la colonne, transfert de la ligne',
  8: 'office de la plus haute, transfert de l’autre',
  9: 'office de la fête mobile, mémoire de l’autre à Laudes',
};

/** Côté gagnant d'un code : la ligne (sanctoral), la colonne (temporal), ou `null` (8, 9, 0). */
export function readWinningSide(code: number): 'row' | 'column' | null {
  if ([1, 3, 4, 6].includes(code)) return 'row';
  if ([2, 5, 7].includes(code)) return 'column';
  return null;
}
