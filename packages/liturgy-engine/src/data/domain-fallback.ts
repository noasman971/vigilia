// Existence d'un fichier latin, d'après SetupString.pl de Divinum Officium (`checklatinfile`) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * `checklatinfile` (`SS` l. 961-982, relu le 10 décembre 2026), composé avec la présence du fichier
 * dans l'instantané (ADR 0008, section 4.2). `CalendarData.headers` a une entrée par fichier qui a au
 * moins un texte latin dans le domaine : c'est le test `hasFile` de `TextLookup`, sans lecture de la
 * base.
 *
 * - Office : le fichier existe dans `horas`.
 * - Messe : dans `missa`, sinon dans `horas` (l. 974-975) ; seulement dans `horas` si le nom contient
 *   « C1 » suivi ou non d'une lettre (l. 968 : communs `C1` à `C12…`, absents de `missa`).
 * - Les renommages des dossiers `Cist`, `M`, `OP` (l. 976-981) ne sont pas portés : hors du rit romain.
 *
 * Le domaine où se lisent les sections (`setupstring_layers`, `SS` l. 551-576) est celui de
 * `findHeaderReadingDomain` (`office-header.ts`).
 */
import type { CalendarData, FileId, TextDomain } from '@vigilia/content-schema';
import { findFileHeaders } from './office-header.ts';

/** Nom qui fait lire un fichier de la messe dans l'office seulement (`SS` l. 968). */
const OFFICE_ONLY_FILE_PATTERN = /C1[a-z]?/;

/**
 * Domaine où se lit un fichier pour un lecteur de ce domaine, ou `null` s'il n'existe pas en latin
 * (`checklatinfile`).
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param file Fichier, normalisé (`normalizeFileId`).
 */
export function findLatinFileDomain(data: CalendarData, domain: TextDomain, file: FileId): TextDomain | null {
  const isInOffice = findFileHeaders(data, 'horas', file) !== undefined;
  if (domain === 'horas' || OFFICE_ONLY_FILE_PATTERN.test(file)) return isInOffice ? 'horas' : null;
  if (findFileHeaders(data, 'missa', file) !== undefined) return 'missa';
  return isInOffice ? 'horas' : null;
}

/**
 * Vrai si le fichier existe en latin pour un lecteur de ce domaine (`checklatinfile`).
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param file Fichier.
 */
export function isLatinFile(data: CalendarData, domain: TextDomain, file: FileId): boolean {
  return findLatinFileDomain(data, domain, normalizeFileId(file)) !== null;
}

/**
 * Chemin sans « dossier/../ » : DO lit `Sancti/../Commune/Propaganda` comme `Commune/Propaganda` (le
 * système de fichiers résout « .. » ; `Transfer/f.txt` l. 22).
 * @param file Fichier tel que DO le compose.
 */
export function normalizeFileId(file: FileId): FileId {
  let current = file;
  for (;;) {
    const next = current.replace(/[^/]+\/\.\.\//, '');
    if (next === current) return current;
    current = next;
  }
}
