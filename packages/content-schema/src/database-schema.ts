/**
 * Schéma SQLite de la base de contenu, commun à content/build/public.sqlite et
 * content/private/prive.sqlite.
 *
 * Repris tel quel de socle-liturgique/src/import.ts. Le schéma définitif arrive en phase 1.
 * L'index de recherche FTS5 est créé par l'app : Node 22 n'embarque pas FTS5.
 *
 * - `sources` : une ligne par fiche de content/sources retenue.
 * - `textes` : une section de Divinum Officium. `dynamique = 1` : le texte contient des
 *   conditions à évaluer selon le jour (`traiterLignes` de @vigilia/liturgy-engine).
 * - `calendrier` : fêtes fixes du calendrier de 1960, jour au format MM-JJ.
 */
export const CONTENT_DATABASE_SCHEMA_SQL = `
CREATE TABLE sources(id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
CREATE TABLE textes(id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL, section TEXT NOT NULL,
  condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL, dynamique INTEGER NOT NULL,
  contenu TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(id));
CREATE INDEX textes_cle ON textes(domaine, fichier, section, langue);
CREATE TABLE calendrier(jour TEXT NOT NULL, ordre INTEGER NOT NULL, fichier TEXT NOT NULL,
  titre TEXT NOT NULL, rang TEXT NOT NULL, PRIMARY KEY(jour, ordre));
`;

/**
 * Langues admises dans la base publique en phase 0 : le latin seul.
 * Le français y entrera source par source, avec une fiche complète et une relecture (phase 7).
 */
export const PUBLIC_DATABASE_LANGUAGES = ['la'] as const;
