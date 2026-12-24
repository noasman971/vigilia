/**
 * Contrôle des fichiers sans en-tête (`__preamble`) face au fichier brut.
 *
 * Divinum Officium ne lit pas les psaumes ni l'ordinaire de la messe par `setupstring`, mais par
 * `do_read` (lu au commit épinglé : `web/cgi-bin/horas/horasscripts.pl`, `sub psalm` ;
 * `web/cgi-bin/missa/ordo.pl`, `sub getordinarium`). Aucun appel à `vero` ni à
 * `process_conditional_lines` n'y a été trouvé ; comment l'affichage traite leurs lignes
 * conditionnelles reste à établir (phase 3 pour l'ordinaire de la messe, phase 5 pour les psaumes). La
 * comparaison principale, elle, prend le préambule rendu par `setupstring` (ADR 0007, section 6.3). Ce
 * contrôle compare donc aussi notre texte au fichier tel que `do_read` le lit.
 *
 * Les gabarits des heures (`horas/Ordinarium/`) sont lus aussi par `do_read`, mais Divinum Officium
 * leur applique `process_conditional_lines` (`web/cgi-bin/horas/horas.pl`, l. 587-610,
 * `getordinarium`). La comparaison principale les prend déjà bruts : ce contrôle les redit.
 */
import type { TextDomain } from '@vigilia/content-schema';
import type { FidelityEntry, FidelityScope } from './fidelity-comparison.ts';
import { normalizeWhitespace } from './normalization.ts';

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/**
 * Lit un fichier comme `do_read` (DivinumOfficium/FileIO.pm) : marque d'ordre des octets retirée en
 * tête, lignes coupées sur `\r?\n`, puis rejointes par `\n`.
 * @param content Contenu du fichier décodé en UTF-8.
 */
export function readLikeDoRead(content: string): string {
  const withoutMark = content.startsWith(BYTE_ORDER_MARK) ? content.slice(BYTE_ORDER_MARK.length) : content;
  return withoutMark.split(/\r?\n/).join('\n');
}

/** Résultat pour un fichier sans en-tête. */
export type RawPreambleResult = {
  domain: TextDomain;
  file: string;
  scope: FidelityScope;
  /** Notre texte, aux espaces près, est le fichier brut. */
  isIdenticalToRawFile: boolean;
  /** Notre ligne porte `is_day_dependent` : le moteur appliquerait les conditions à l'affichage. */
  isDayDependentInVigilia: boolean;
};

/**
 * Compare chaque `__preamble` de Vigilia (une seule variante) au fichier brut.
 * @param entries Entrées de la comparaison.
 * @param readRawFile Lit `web/www/<domaine>/Latin/<fichier>.txt` (sans « Latin/ » pour un dossier hors
 * langue) ; `null` si absent.
 */
export function checkPreamblesAgainstRawFiles(
  entries: readonly FidelityEntry[],
  readRawFile: (domain: TextDomain, file: string) => string | null,
): RawPreambleResult[] {
  const results: RawPreambleResult[] = [];
  for (const entry of entries) {
    const [variant] = entry.vigiliaVariants;
    if (!entry.isPreamble || variant === undefined || entry.vigiliaVariants.length > 1) continue;
    const raw = readRawFile(entry.domain, entry.file);
    results.push({
      domain: entry.domain,
      file: entry.file,
      scope: entry.scope,
      isIdenticalToRawFile:
        raw !== null && normalizeWhitespace(readLikeDoRead(raw)) === normalizeWhitespace(variant.content),
      isDayDependentInVigilia: variant.isDayDependent,
    });
  }
  return results;
}
