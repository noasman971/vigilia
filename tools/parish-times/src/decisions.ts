/**
 * Ce qu'une personne a décidé : horaires corrigés, paroisses qui refusent, sites ajoutés. Gardé dans un fichier du dépôt, pour que
 * la tournée de chaque jour, faite ailleurs, en tienne compte aussi. Aucun nom, aucune adresse de qui a signalé.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { linkSite } from './site-links.ts';
import type { Store } from './store.ts';
import type { TimeRule } from './types.ts';

type Correction = {
  readonly place: string;
  readonly rules: readonly TimeRule[];
  readonly note: string;
  readonly proof: string;
  /** Ce que le site disait ce jour-là ; vide : on ne le savait pas. */
  readonly against: readonly TimeRule[];
  readonly made: string;
};
export type Decisions = {
  readonly corrections: readonly Correction[];
  readonly refusals: readonly { readonly host: string; readonly since: string }[];
  readonly sites: readonly { readonly place: string; readonly address: string }[];
};

const NONE: Decisions = { corrections: [], refusals: [], sites: [] };

export const readDecisions = (path: string): Decisions =>
  existsSync(path) ? { ...NONE, ...(JSON.parse(readFileSync(path, 'utf8')) as Partial<Decisions>) } : NONE;

/** Met la base d'accord avec le fichier : lui seul fait foi. Une église encore inconnue attend la tournée suivante. */
export function applyDecisions(store: Store, { corrections, refusals, sites }: Decisions): void {
  store.together(() => {
    store.run('DELETE FROM corrections');
    for (const { place, rules, note, proof, against, made } of corrections)
      store.run(
        'INSERT INTO corrections SELECT id, ?, ?, ?, ?, ? FROM places WHERE id = ?',
        ...[JSON.stringify(rules), note, proof, JSON.stringify(against), made, place],
      );
    store.run("UPDATE sites SET refused_at = ''");
    for (const { host, since } of refusals)
      store.run(
        `INSERT INTO sites (host, start, refused_at) VALUES (?1, 'https://' || ?1 || '/', ?2)
         ON CONFLICT (host) DO UPDATE SET refused_at = excluded.refused_at`,
        ...[host, since],
      );
    for (const { place, address } of sites) {
      if (store.run('UPDATE places SET is_wanted = 1 WHERE id = ?', place) > 0)
        linkSite(store, place, address, 'main');
    }
  });
}

export function collectDecisions(store: Store): Decisions {
  type Row = { place: string; rules: string; note: string; proof: string; against: string; made: string };
  const corrections = store.list<Row>(
    'SELECT place, rules, note, proof, against, made_at AS made FROM corrections ORDER BY place',
  );
  return {
    corrections: corrections.map((row) => ({
      ...row,
      rules: JSON.parse(row.rules) as TimeRule[],
      against: JSON.parse(row.against) as TimeRule[],
    })),
    refusals: store
      .list<{ host: string; since: string }>(
        "SELECT host, refused_at AS since FROM sites WHERE refused_at <> '' ORDER BY host",
      )
      .map((row) => ({ ...row })),
    sites: store
      .list<{ place: string; address: string }>(
        `SELECT x.place, CASE x.page WHEN '' THEN s.start ELSE x.page END AS address
         FROM site_places x JOIN sites s ON s.host = x.host WHERE x.origin = 'main' ORDER BY x.place`,
      )
      .map((row) => ({ ...row })),
  };
}

export const writeDecisions = (path: string, decisions: Decisions): void =>
  writeFileSync(path, `${JSON.stringify(decisions, null, 2)}\n`);
