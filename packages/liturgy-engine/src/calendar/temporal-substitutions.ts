/**
 * Remplacements de fichiers du temporal de 1960 (`Tabulae/Tempora/Generale.txt`, 25 lignes ; ADR 0008,
 * sections 4.4 et 5.3 ; `docs/calendrier.md`, « Temporal »). La base les donne dans
 * `CalendarData.temporalSubstitutions` (schéma 2). `occurrence` les lit par
 * `get_from_directorium('tempora', $version, $tday)` (`hc` l. 146-148, relu le 10 décembre 2026).
 *
 * Toutes les cibles de 1960 sont des fichiers du temporal (`Tempora/Quad6-0` → `Tempora/Quad6-0r`) :
 * la branche de DO pour une cible du sanctoral (fête mobile du propre, `hc` l. 269-292) est morte dans
 * le calendrier général et n'est pas portée ; une telle cible est ignorée (test avec la base :
 * `packages/liturgy-cli/test-content/special-files.test.ts`).
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';

/** Une cible de remplacement est du temporal si son nom contient « Tempora » (`hc` l. 156). */
const TEMPORAL_TARGET_PATTERN = /Tempora/i;

/**
 * Fichier qui remplace celui du jour, ou `null`.
 * @param data Instantané du calendrier.
 * @param dayFile Fichier du jour (`$tday`, `Tempora/Quad6-0`).
 */
export function findTemporalSubstitution(data: CalendarData, dayFile: FileId): FileId | null {
  const target = data.temporalSubstitutions.get(dayFile);
  if (target === undefined || !TEMPORAL_TARGET_PATTERN.test(target)) return null;
  return target;
}
