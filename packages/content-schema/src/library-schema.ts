/**
 * Schéma de la « bibliothèque » : les Bibles et les textes de dévotion que l'app montre à côté de la base de contenu
 * (ADR 0011, section 5). Une base à part : on ajoute ou on retire une Bible sans reconstruire le latin du missel, et
 * chaque texte garde ses propres droits.
 *
 * Deux versions du même schéma : « public », les seuls textes au statut publiable, et « private », pour l'essai sur le
 * téléphone du propriétaire. La seconde n'est jamais versionnée ni diffusée.
 */

/** Version du schéma, dans `PRAGMA user_version`. */
export const LIBRARY_DATABASE_SCHEMA_VERSION = 1;

/** Tables de la bibliothèque. */
export const LIBRARY_DATABASE_SCHEMA = `
-- kind : « public » ou « private ».
CREATE TABLE metadata (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;

-- Une ligne par Bible, dans l'ordre du choix.
CREATE TABLE bibles (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL UNIQUE,
  -- « Bible Fillion ».
  name TEXT NOT NULL,
  -- « Français, 1922-1925. Traduite de la Vulgate. »
  detail TEXT NOT NULL,
  -- « la » ou « fr ».
  language TEXT NOT NULL,
  -- « vulgate » ou « hebrew » : les psaumes 10 à 147 n'ont pas le même numéro.
  psalm_numbering TEXT NOT NULL,
  -- Mention que la licence demande sous un texte partagé ; vide si elle n'en demande pas.
  credit TEXT NOT NULL,
  -- Fiche de content/sources.
  source_id TEXT NOT NULL,
  rights_status TEXT NOT NULL
) WITHOUT ROWID;

-- Livres, dans l'ordre de la Vulgate.
CREATE TABLE books (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  latin_name TEXT NOT NULL,
  -- law, history, wisdom, prophets, gospels, acts-and-letters, revelation.
  section TEXT NOT NULL,
  chapter_count INTEGER NOT NULL
) WITHOUT ROWID;

-- Versets tels que dans la source : numéros de la source, aucun mot changé.
CREATE TABLE verses (
  bible TEXT NOT NULL REFERENCES bibles (id),
  book TEXT NOT NULL REFERENCES books (id),
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  text TEXT NOT NULL,
  -- 1 : un alinéa finit après ce verset (signe « ¶ » de la Vulgate, ôté du texte).
  ends_paragraph INTEGER NOT NULL,
  PRIMARY KEY (bible, book, chapter, verse)
) WITHOUT ROWID;

-- Textes de dévotion, en JSON : « rosary » (type RosaryTexts de l'app).
CREATE TABLE documents (
  name TEXT PRIMARY KEY,
  content TEXT NOT NULL
) WITHOUT ROWID;
`;
