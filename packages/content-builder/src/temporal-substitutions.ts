/**
 * Remplacements du temporal valables en 1960 : table `temporal_substitutions` du schéma 2 (ADR 0008,
 * section 4.4), lue dans `web/www/Tabulae/Tempora/Generale.txt` de la copie de Divinum Officium.
 *
 * Lecture portée de Divinum Officium (code sous licence MIT, Copyright (c) 2026 Divinum Officium ;
 * avis complet : THIRD_PARTY_LICENSES.md) :
 * - `do_read` (`FileIO.pm`, l. 17-30) : marque d'ordre des octets ôtée, lignes coupées sur `\r?\n` ;
 * - `load_tempora` (`Directorium.pm`, l. 99-126) : chaque ligne coupée sur `\s*;;\s*` en (ligne,
 *   versions) ; gardée si ses versions sont fausses pour Perl (`!$ver` : absentes, vides ou « 0 »),
 *   ou si elles contiennent « 1960 » (colonne `transfer` de `Tabulae/data.txt` pour « Rubrics 1960 -
 *   1960 »), motif sans `\b` ; puis coupée au premier « = » en (clé, valeur) ; une clé répétée garde
 *   sa dernière valeur (hachage de Perl). « Rubrics 1960 - 1960 » n'a pas de version de base pour
 *   cette table (colonne `transferbase` vide) : `get_from_directorium` (l. 202-227) ne lit rien d'autre.
 *
 * Ce que Divinum Officium lit de cette table (`get_from_directorium('tempora', …)`, trois lecteurs,
 * dans `web/cgi-bin/horas/`) :
 * - `horascommon.pl`, l. 141 et 146-147 : la clé du temporal du jour (`Tempora/<semaine>-<jour>`),
 *   dont la valeur remplace le fichier si elle contient « Tempora » (l. 157), coupée sur « ~ » s'il y
 *   en a (l. 150-155) ;
 * - `horascommon.pl`, l. 68, et `kalendar/kal.pl`, l. 118 : la clé `MM-JJ` d'un transfert permanent ;
 * - `specmatins.pl`, l. 1720-1724 (`resolveTempNat`, leçons de Noël) : une clé `Tempora/NatJJ.txt`,
 *   avec « .txt ». Aucune clé de `Generale.txt` ne finit par « .txt » (vérifié au commit épinglé) :
 *   cette lecture n'y trouve jamais rien, et la table ne s'applique pas à ces leçons.
 *
 * D'où les règles de la construction :
 * - une clé `Tempora/…` entre dans la table ;
 * - une clé qui n'est ni `Tempora/…` ni `MM-JJ` n'est jamais lue (`C05-18=Votive/Coronatio`) : elle
 *   est écartée et notée au rapport ;
 * - une clé `MM-JJ`, une valeur hors de `Tempora/` ou à plusieurs fichiers (« ~ »), une valeur sans
 *   texte latin dans l'un des deux domaines arrêtent la construction. Le schéma 2 ne prévoit pas ces
 *   cas, et aucun n'existe au commit épinglé (vérifié le 10 décembre 2026) : un nouveau commit qui en
 *   apporte un doit être examiné.
 *
 * Même algorithme que la lecture de l'oracle
 * (`tools/reference/src/liturgy/temporal-substitutions-1960.ts`), écrit une seconde fois : les deux
 * lectures ne sont pas indépendantes, une erreur commune échapperait au contrôle croisé de
 * `liturgie:comparer` (ADR 0008, section 8.8). Celui-ci vérifie que la table égale la lecture de
 * l'oracle sur la même copie, pas que la lecture est fidèle à Divinum Officium.
 * La fidélité repose sur les tests de `selectTemporalSubstitutions`, sur la relecture des lignes de
 * Divinum Officium citées ici, et sur `tools/reference/test-oracle/temporal-substitutions.test.ts`
 * (`npm run test:oracle`), qui confronte les deux lectures à `get_from_directorium` lancé par Perl.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { TEXT_DOMAINS } from '@vigilia/content-schema';

/** Fichier lu, depuis `web/www` de la copie. */
export const TEMPORAL_SUBSTITUTIONS_FILE = 'Tabulae/Tempora/Generale.txt';

/** Version de Divinum Officium dont on lit les lignes. */
export const TEMPORAL_SUBSTITUTIONS_VERSION = 'Rubrics 1960 - 1960';

/** Colonne `transfer` de `Tabulae/data.txt` pour cette version, appliquée comme motif sans `\b`. */
const VERSION_PATTERN = /1960/u;

/** Marque d'ordre des octets, ôtée par `do_read`. */
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/** Préfixe d'une clé, ou d'une valeur, du temporal. */
const TEMPORAL_PREFIX = 'Tempora/';

/** Clé d'un transfert permanent, lue par `horascommon.pl` l. 68. */
const MONTH_DAY_KEY_PATTERN = /^\d\d-\d\d$/u;

/** Une ligne gardée : numéro (à partir de 1), fichier remplacé, fichier lu à sa place. */
export type TemporalSubstitutionLine = { line: number; fromFile: string; toFile: string };

/** Une ligne valable pour 1960 que Divinum Officium ne lit jamais, et pourquoi. */
export type ExcludedTemporalSubstitution = TemporalSubstitutionLine & { reason: string };

/** Ce que la construction note de la table (champ `temporalSubstitutions` du rapport). */
export type TemporalSubstitutionsReport = {
  /** Fichier lu, depuis la racine de la copie. */
  source: string;
  version: string;
  /** Lignes écrites dans la table. */
  count: number;
  excluded: ExcludedTemporalSubstitution[];
};

const UNREAD_KEY_REASON =
  'Clé ni « Tempora/… » ni « MM-JJ » : jamais lue par Divinum Officium ' +
  '(horas/horascommon.pl, l. 68 et 146-147 ; horas/kalendar/kal.pl, l. 118 ; horas/specmatins.pl, l. 1723).';

/** Vrai si `load_tempora` garde une ligne de ces versions (`!$ver || $ver =~ /1960/`). */
function isKeptVersion(version: string | undefined): boolean {
  return version === undefined || version === '' || version === '0' || VERSION_PATTERN.test(version);
}

/**
 * Lignes valables pour 1960, la dernière valeur de chaque clé, dans l'ordre du fichier.
 * @throws Error si une ligne gardée n'a pas de « = » (le hachage de Perl serait décalé).
 */
function readKeptLines(text: string): TemporalSubstitutionLine[] {
  const byKey = new Map<string, TemporalSubstitutionLine>();
  const content = text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
  content.split(/\r?\n/u).forEach((rawLine, index) => {
    const [line = '', version] = rawLine.split(/\s*;;\s*/u);
    if (line === '' || !isKeptVersion(version)) return;
    const separator = line.indexOf('=');
    if (separator < 0) throw new Error(`${TEMPORAL_SUBSTITUTIONS_FILE}, ligne ${index + 1} : « = » attendu.`);
    const fromFile = line.slice(0, separator);
    byKey.delete(fromFile);
    byKey.set(fromFile, { line: index + 1, fromFile, toFile: line.slice(separator + 1) });
  });
  return [...byKey.values()].sort((left, right) => left.line - right.line);
}

function describeLine(entry: TemporalSubstitutionLine): string {
  return `${TEMPORAL_SUBSTITUTIONS_FILE}, ligne ${entry.line} (${entry.fromFile}=${entry.toFile})`;
}

/** Une ligne que le schéma 2 ne sait pas porter : message d'erreur, ou `null`. */
function describeUnsupportedLine(entry: TemporalSubstitutionLine): string | null {
  if (MONTH_DAY_KEY_PATTERN.test(entry.fromFile)) {
    return `${describeLine(entry)} : transfert permanent d'un jour, non prévu par le schéma 2.`;
  }
  if (!entry.fromFile.startsWith(TEMPORAL_PREFIX)) return null;
  if (entry.toFile.includes('~')) {
    return `${describeLine(entry)} : plusieurs fichiers (« ~ »), non prévu par le schéma 2.`;
  }
  if (!entry.toFile.startsWith(TEMPORAL_PREFIX) || entry.toFile === entry.fromFile) {
    return `${describeLine(entry)} : valeur hors du temporal ou égale à la clé, non prévue par le schéma 2.`;
  }
  return null;
}

/**
 * Sépare les lignes 1960 de `Generale.txt` en remplacements et lignes jamais lues.
 * @param text Contenu du fichier, décodé en UTF-8.
 * @throws Error en français : ligne sans « = », ou ligne que le schéma 2 ne prévoit pas.
 */
export function selectTemporalSubstitutions(text: string): {
  substitutions: TemporalSubstitutionLine[];
  excluded: ExcludedTemporalSubstitution[];
} {
  const lines = readKeptLines(text);
  const problems = lines.map(describeUnsupportedLine).filter((problem) => problem !== null);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return {
    substitutions: lines.filter((entry) => entry.fromFile.startsWith(TEMPORAL_PREFIX)),
    excluded: lines
      .filter((entry) => !entry.fromFile.startsWith(TEMPORAL_PREFIX))
      .map((entry) => ({ ...entry, reason: UNREAD_KEY_REASON })),
  };
}

/**
 * Lit `Generale.txt` dans la copie.
 * @param webRoot Dossier `web/www` de la copie de Divinum Officium.
 * @throws Error en français si le fichier manque : une table vide passerait sans bruit.
 */
export function readTemporalSubstitutions(webRoot: string): ReturnType<typeof selectTemporalSubstitutions> {
  const path = join(webRoot, ...TEMPORAL_SUBSTITUTIONS_FILE.split('/'));
  if (!existsSync(path)) {
    throw new Error(
      `web/www/${TEMPORAL_SUBSTITUTIONS_FILE} absent de la copie de Divinum Officium : ` +
        'relance « npm run contenu:sources ».',
    );
  }
  return selectTemporalSubstitutions(readFileSync(path, 'utf8'));
}

/**
 * Fichiers visés sans texte de la source dans un domaine : la messe et l'office lisent tous deux le
 * fichier remplacé (`officestring`).
 */
function listMissingTargets(
  database: DatabaseSync,
  substitutions: readonly TemporalSubstitutionLine[],
  sourceId: string,
): string[] {
  const findText = database.prepare(
    'SELECT 1 AS found FROM texts WHERE domain = ? AND file = ? AND source_id = ? LIMIT 1',
  );
  return substitutions.flatMap((entry) =>
    TEXT_DOMAINS.filter((domain) => findText.get(domain, entry.toFile, sourceId) === undefined).map(
      (domain) => `${describeLine(entry)} : aucun texte de « ${sourceId} » pour ${domain}/${entry.toFile}.`,
    ),
  );
}

/**
 * Lit les remplacements de 1960 et les écrit dans `temporal_substitutions`, textes déjà écrits.
 * @param database Base en construction, au schéma 2.
 * @param webRoot Dossier `web/www` de la copie.
 * @param sourceId Fiche du calendrier (`calendarSourceId`), qui couvre `Generale.txt`.
 * @returns Le rapport de la table.
 * @throws Error en français si un fichier visé n'a pas de texte dans l'un des deux domaines.
 */
export function insertTemporalSubstitutions(
  database: DatabaseSync,
  webRoot: string,
  sourceId: string,
): TemporalSubstitutionsReport {
  const { substitutions, excluded } = readTemporalSubstitutions(webRoot);
  const missingTargets = listMissingTargets(database, substitutions, sourceId);
  if (missingTargets.length > 0) throw new Error(missingTargets.join('\n'));
  const insert = database.prepare(
    'INSERT INTO temporal_substitutions (from_file, to_file, source_id) VALUES (?, ?, ?)',
  );
  for (const entry of substitutions) insert.run(entry.fromFile, entry.toFile, sourceId);
  return {
    source: `web/www/${TEMPORAL_SUBSTITUTIONS_FILE}`,
    version: TEMPORAL_SUBSTITUTIONS_VERSION,
    count: substitutions.length,
    excluded,
  };
}
