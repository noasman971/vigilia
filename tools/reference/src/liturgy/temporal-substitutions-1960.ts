/**
 * Lignes 1960 de `web/www/Tabulae/Tempora/Generale.txt`, lues dans la copie de Divinum Officium
 * (ADR 0008, sections 4.4 et 8.2).
 *
 * Ce fichier reproduit le filtre de `load_tempora` (Divinum Officium, `Directorium.pm`, l. 99-126,
 * code sous licence MIT, Copyright (c) 2026 Divinum Officium ; avis complet : THIRD_PARTY_LICENSES.md) :
 * - lecture de `do_read` (`FileIO.pm`, l. 17-30) : marque d'ordre des octets ôtée, lignes coupées
 *   sur `\r?\n` ;
 * - chaque ligne coupée sur `\s*;;\s*` en (ligne, version) ;
 * - ligne gardée si sa version est fausse pour Perl (`!$ver` : absente, vide ou « 0 »), ou si elle
 *   contient « 1960 » (colonne `transfer` de `Tabulae/data.txt` pour « Rubrics 1960 - 1960 ») : une
 *   recherche de motif, sans `\b` ;
 * - ligne gardée coupée au premier « = » en (fichier remplacé, fichier lu) ; une clé répétée garde sa
 *   dernière valeur, comme un hachage de Perl.
 *
 * Seule retouche : une clé qui ne commence pas par `Tempora/` n'est jamais lue par Divinum Officium
 * (`C05-18=Votive/Coronatio`, fichier absent). Elle est écartée et notée.
 *
 * Sortie : `.cache/reference/liturgy/oracle/temporal-substitutions-1960.json` (sans texte liturgique :
 * des noms de fichiers). Elle borne la garde « base au schéma 1 » (P02) et sert au contrôle croisé de
 * la table de P06.
 *
 * `content-builder/src/temporal-substitutions.ts` écrit la table avec le même algorithme, écrit une
 * seconde fois : les deux lectures ne sont pas indépendantes. Leur fidélité à `load_tempora` est
 * testée par `test-oracle/temporal-substitutions.test.ts` (Perl de Divinum Officium).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Chemin du fichier lu, depuis la racine de la copie. */
export const TEMPORAL_SUBSTITUTIONS_SOURCE_PATH = 'web/www/Tabulae/Tempora/Generale.txt';

/** Version de Divinum Officium lue, et motif de sa colonne `transfer` (`Tabulae/data.txt`). */
export const TEMPORAL_SUBSTITUTIONS_VERSION = 'Rubrics 1960 - 1960';
const TRANSFER_VERSION_PATTERN = /1960/u;

/** Vrai si `load_tempora` garde une ligne de cette version (`!$ver || $ver =~ /1960/`). */
function isKeptVersion(version: string | undefined): boolean {
  return version === undefined || version === '' || version === '0' || TRANSFER_VERSION_PATTERN.test(version);
}

/** Marque d'ordre des octets, ôtée par do_read. */
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/** Préfixe des clés lues par `officestring` (fichiers du temporal). */
const TEMPORAL_KEY_PREFIX = 'Tempora/';

/** Un remplacement de fichier du temporal : numéro de ligne (à partir de 1), fichier remplacé, fichier lu. */
export type TemporalSubstitution = { line: number; from: string; to: string };

/** Contenu de `temporal-substitutions-1960.json`. */
export type TemporalSubstitutionsFile = {
  schema: 1;
  source: string;
  divinumOfficiumCommit: string;
  version: string;
  /** Remplacements gardés, dans l'ordre du fichier. */
  substitutions: TemporalSubstitution[];
  /** Lignes valables pour 1960 mais jamais lues (clé hors du temporal). */
  excluded: TemporalSubstitution[];
};

/**
 * Lignes 1960 d'un texte au format de `Generale.txt`.
 * @param text Contenu du fichier, décodé en UTF-8.
 * @returns Remplacements gardés et lignes écartées.
 * @throws Error si une ligne gardée n'a pas de « = » (le hachage de Divinum Officium serait décalé).
 */
export function selectTemporalSubstitutions1960(text: string): {
  substitutions: TemporalSubstitution[];
  excluded: TemporalSubstitution[];
} {
  const byKey = new Map<string, TemporalSubstitution>();
  const lines = (text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text).split(/\r?\n/u);
  lines.forEach((rawLine, index) => {
    const [line = '', version] = rawLine.split(/\s*;;\s*/u);
    if (line === '' || !isKeptVersion(version)) return;
    const separator = line.indexOf('=');
    if (separator < 0)
      throw new Error(`${TEMPORAL_SUBSTITUTIONS_SOURCE_PATH}, ligne ${index + 1} : « = » attendu.`);
    const from = line.slice(0, separator);
    byKey.delete(from);
    byKey.set(from, { line: index + 1, from, to: line.slice(separator + 1) });
  });
  const entries = [...byKey.values()].sort((left, right) => left.line - right.line);
  return {
    substitutions: entries.filter((entry) => entry.from.startsWith(TEMPORAL_KEY_PREFIX)),
    excluded: entries.filter((entry) => !entry.from.startsWith(TEMPORAL_KEY_PREFIX)),
  };
}

/**
 * Lit les lignes 1960 de `Generale.txt` dans la copie de Divinum Officium.
 * @param cacheDirectory Racine de la copie.
 * @param commit Commit de la copie, noté dans la sortie.
 */
export function readTemporalSubstitutions1960(
  cacheDirectory: string,
  commit: string,
): TemporalSubstitutionsFile {
  const text = readFileSync(join(cacheDirectory, TEMPORAL_SUBSTITUTIONS_SOURCE_PATH), 'utf8');
  return {
    schema: 1,
    source: TEMPORAL_SUBSTITUTIONS_SOURCE_PATH,
    divinumOfficiumCommit: commit,
    version: TEMPORAL_SUBSTITUTIONS_VERSION,
    ...selectTemporalSubstitutions1960(text),
  };
}
