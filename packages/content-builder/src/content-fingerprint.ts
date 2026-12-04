/**
 * Empreinte du contenu d'une base (ADR 0007, section 2.3).
 *
 * SHA-256 de `sources`, `texts` et `calendar_entries`, lus dans un ordre fixe. Ni `metadata` ni
 * `texts.id` n'y entrent : deux constructions des mêmes entrées ont la même empreinte.
 */
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/** Tables lues, dans cet ordre, avec leurs colonnes et leur tri. */
export const CONTENT_FINGERPRINT_TABLES = [
  {
    table: 'sources',
    columns: [
      'id',
      'name',
      'authors',
      'edition',
      'url',
      'license',
      'rights_status',
      'proof',
      'digital_file',
      'note',
      'reviewer',
      'reviewed_on',
    ],
    orderBy: ['id'],
  },
  {
    table: 'texts',
    columns: [
      'domain',
      'file',
      'section',
      'variant_condition',
      'language',
      'position',
      'is_day_dependent',
      'content',
      'source_id',
      'reviewer',
      'reviewed_on',
    ],
    orderBy: ['domain', 'file', 'section', 'variant_condition', 'language'],
  },
  {
    table: 'calendar_entries',
    columns: ['month_day', 'position', 'file', 'title', 'rank', 'source_id'],
    orderBy: ['month_day', 'position'],
  },
] as const;

/** Préfixe de l'empreinte écrite dans `metadata.content_fingerprint`. */
export const CONTENT_FINGERPRINT_PREFIX = 'sha256:';

/**
 * Calcule l'empreinte du contenu d'une base au schéma version 1.
 * @param database Base ouverte (lecture seule suffit).
 * @returns « sha256: » suivi de 64 caractères hexadécimaux minuscules.
 */
export function computeContentFingerprint(database: DatabaseSync): string {
  const hash = createHash('sha256');
  for (const { table, columns, orderBy } of CONTENT_FINGERPRINT_TABLES) {
    hash.update(`#${table}\n`, 'utf8');
    // « all » plutôt qu'« iterate » : sous Node 22.14, une requête parcourue par « iterate » peut être
    // finalisée par le ramasse-miettes en cours de route (« statement has been finalized »).
    const rows = database
      .prepare(`SELECT ${columns.join(', ')} FROM ${table} ORDER BY ${orderBy.join(', ')}`)
      .all();
    for (const row of rows) {
      const values = columns.map((column) => row[column]);
      hash.update(`${JSON.stringify(values)}\n`, 'utf8');
    }
  }
  return `${CONTENT_FINGERPRINT_PREFIX}${hash.digest('hex')}`;
}
