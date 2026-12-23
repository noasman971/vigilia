/**
 * Citations d'une règle (ADR 0008, sections 3.6 et 7.1) : numéro du Code des rubriques ou repère dans
 * une autre source écrite, et lignes de Divinum Officium. Le moteur ne recopie aucun texte : il cite.
 *
 * Sources (sigles du registre, `docs/decisions-rubriques.md`, « Sources des règles ») :
 * - `CR` : Code des rubriques de 1960, numéros de la traduction anglaise de l'aide de DO, à vérifier
 *   (Q-E1) ;
 * - `TAB`, `OCC`, `CONC` : tableaux de l'aide de DO (`Tables 1960.txt`, tableaux d'occurrence et de
 *   concurrence) ;
 * - `VAR`, `CAL`, `YP` : `Variationes1960.html`, `1960calendarium.pdf`, `yearparts.pdf` ;
 * - `OM` : rubriques de l'ordinaire de la messe, telles que la base les donne (`Ordo/Ordo` de DO).
 */

/** Sources des règles écrites. */
export const RUBRIC_SOURCES = ['CR', 'TAB', 'VAR', 'CAL', 'OCC', 'CONC', 'YP', 'OM'] as const;

/** Source d'une règle écrite. */
export type RubricSource = (typeof RUBRIC_SOURCES)[number];

/**
 * Règle citée : un numéro (« CR n. 111b » : `number` vaut « 111b »), ou un autre repère dans la source
 * (« TAB, note 3 » : `place` vaut « note 3 »). Exactement l'un des deux.
 */
export type RubricCitation =
  | { readonly source: RubricSource; readonly number: string; readonly place?: never }
  | { readonly source: RubricSource; readonly place: string; readonly number?: never };

/**
 * Lignes de Divinum Officium : fichier (chemin de la copie, ou sigle du registre : `hc`, `pr`, `or`,
 * `SS`, `Date`, `Dir`, `Main`), et repère dans le fichier (« l. 379-381 », « [Rank] »…). Lignes lues
 * à la date notée par le registre ou l'ADR, à relire avant chaque port.
 */
export type DoSourceCitation = { readonly file: string; readonly lines: string };

/**
 * Citation telle qu'écrite dans le registre : « CR n. 91 », « CAL, janvier ».
 * @param citation Règle citée.
 */
export function formatRubricCitation(citation: RubricCitation): string {
  return citation.number === undefined
    ? `${citation.source}, ${citation.place}`
    : `${citation.source} n. ${citation.number}`;
}

/**
 * Lignes de DO telles qu'écrites dans le registre : « `hc` l. 379-381 », « `SS`, conditions… ».
 * @param citation Lignes de DO.
 */
export function formatDoSourceCitation(citation: DoSourceCitation): string {
  if (citation.lines === '') return `\`${citation.file}\``;
  const separator = citation.lines.startsWith('l. ') ? ' ' : ', ';
  return `\`${citation.file}\`${separator}${citation.lines}`;
}
