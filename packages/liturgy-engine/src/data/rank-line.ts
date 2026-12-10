// Ligne de [Rank], d'après horascommon.pl de Divinum Officium (`split(";;", $rank)`, `extract_common`)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Analyse de la ligne de [Rank] (ADR 0008, section 5.3 ; `docs/calendrier.md`, « En-têtes »). Forme de
 * DO : `Titre;;Rang ancien;;Nombre;;Commun`. Seul le nombre (troisième champ) se compare ; le rang
 * ancien sert à des tests (« Vigilia », « Feria ») ; le commun est lu plus tard (`extract_common`,
 * `hc` l. 1589-1630). Lignes relues le 10 décembre 2026 (`hc` l. 190, 245, 1589).
 */

/** Ligne de [Rank] analysée. */
export type RankLine = {
  /** Ligne entière, après le remplacement du titre par [Officium]. */
  readonly line: string;
  /** Champ 0 : titre. */
  readonly title: string;
  /** Champ 1 : rang ancien, en texte (`Duplex I classis`, `Feria major`…). */
  readonly oldRank: string;
  /** Champ 2 : nombre comparé (`6.01`, `2.1`) ; 0 si le champ est vide ou n'est pas un nombre. */
  readonly rank: number;
  /** Champ 3 : commun (`ex C11`, `vide Sancti/01-01`), ou `null`. */
  readonly commune: string | null;
};

/**
 * Valeur numérique d'un champ, comme Perl en contexte numérique : nombre de tête, 0 sinon.
 * @param field Champ brut (« 5 », « 6.01 », « 5\n »).
 */
export function readPerlNumber(field: string): number {
  const match = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/.exec(field);
  return match === null ? 0 : Number(match[1]);
}

/**
 * Analyse une ligne de [Rank].
 * @param line Ligne de [Rank] (`readRankLine`).
 */
export function parseRankLine(line: string): RankLine {
  const fields = line.split(';;');
  const commune = fields[3]?.trim() ?? '';
  return {
    line,
    title: fields[0] ?? '',
    oldRank: fields[1] ?? '',
    rank: readPerlNumber(fields[2] ?? ''),
    commune: commune === '' ? null : commune,
  };
}

/**
 * Change le nombre d'une ligne de [Rank], le reste gardé (`officestring`, `SS` l. 877-878).
 * @param rank Ligne analysée.
 * @param from Texte du nombre à remplacer (« 2.1 »).
 * @param to Nouveau nombre (« 4.9 »).
 */
export function replaceRankNumber(rank: RankLine, from: string, to: string): RankLine {
  const replaced = rank.line.replace(`;;${from}`, `;;${to}`);
  return replaced === rank.line ? rank : parseRankLine(replaced);
}

/**
 * Ajoute un texte à la fin du titre (`officestring`, `SS` l. 905-910 : « semaine mois »). Comme le
 * `split` de Perl, les champs vides de fin tombent (`Titre;;Feria;;1;;` devient `Titre …;;Feria;;1`).
 * @param rank Ligne analysée.
 * @param suffix Texte ajouté, espaces compris.
 */
export function appendToRankTitle(rank: RankLine, suffix: string): RankLine {
  const fields = rank.line.split(';;');
  while (fields.length > 0 && fields[fields.length - 1] === '') fields.pop();
  fields[0] = `${fields[0] ?? ''}${suffix}`;
  return parseRankLine(fields.join(';;'));
}
