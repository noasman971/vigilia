// Clé d'une mémoire de la messe, d'après missa/propers.pl de Divinum Officium (`setcc`, l. 379-431)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Clé de tri de `setcc` (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») : base tirée de la
 * ligne de rang de la mémoire (dimanche 10, férie majeure 50, jour dans une octave 40, vigile 60, saint
 * 30 + 8 − rang, simple ou texte inclus 80, 99 le dimanche des Missions ; `Comkey=` de la règle), puis
 * « 1 » pour une mémoire « occurrente » (codes 1, 11), « 0 » sinon, puis l'indice d'insertion.
 */

/** Base de la clé (l. 401-420). */
function computeKeyBase(rankLine: string, code: number, isMissionSunday: boolean): number {
  if (/Dominica/i.test(rankLine) && code < 10) return 10;
  if (/;;Feria/i.test(rankLine) && /;;[23456]/.test(rankLine)) return 50;
  if (/infra Octav/i.test(rankLine)) return 40;
  if (/Vigilia com/i.test(rankLine) || code % 10 === 3) return 60;
  const saint = /;;([2-7])/.exec(rankLine);
  if (saint !== null && code < 10) return 30 + (8 - Number(saint[1]));
  if (/;;1/.test(rankLine) || code >= 10) return isMissionSunday ? 99 : 80;
  return 90;
}

/**
 * Clé de `setcc`, en chaîne (DO trie les clés en chaînes, `getcc`).
 * @param rankLine Ligne de rang de la source (`$c{Rank}`).
 * @param rule Règle de la source (`$c{Rule}`).
 * @param code Code de `setcc` (2 : fichier de la liste ; 10 : texte inclus ; 22 : inclus dans la mémoire).
 * @param index Indice d'insertion (`$ccind`).
 * @param isMissionSunday Dimanche des Missions (`world_mission_sunday`).
 */
export function computeSetccKey(
  rankLine: string,
  rule: string,
  code: number,
  index: number,
  isMissionSunday: boolean,
): string {
  const comkey = /Comkey=([0-9]+)/i.exec(rule);
  const base = comkey === null ? String(computeKeyBase(rankLine, code, isMissionSunday)) : comkey[1]!;
  return `${base}${code % 10 === 1 ? '1' : '0'}${index}`;
}
