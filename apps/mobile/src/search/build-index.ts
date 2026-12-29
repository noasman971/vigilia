/**
 * Index de recherche (FTS5) : une base à part, tirée de la base de contenu, effaçable à tout moment.
 *
 * Il ne garde que des mots repliés et des numéros de `texts.id`. Ces numéros ne valent que pour un fichier
 * de base : l'index en porte donc le nom, et un autre fichier donne un autre index.
 *
 * Construit en SQL pur, hors du fil de l'interface, par tranches, sous un nom provisoire. Le nom final n'est
 * donné qu'à la fin : une coupure ne laisse qu'un « .partiel », effacé à la reprise. Module pur : le
 * dossier et SQLite arrivent en argument.
 */
import type { SqlRows } from '@vigilia/content-reader';
import { foldSql } from './fold.ts';
import type { SearchDatabase, SearchFolder } from './types.ts';

/** À augmenter si le repli, les textes choisis ou la table changent : l'index est alors reconstruit. */
const INDEX_VERSION = 2;
/** Numéros de `texts.id` par transaction : assez peu pour s'arrêter vite. */
const SLICE_SIZE = 1000;
const PARTIAL_SUFFIX = '.partiel';

const quoteSql = (value: string) => `'${value.replaceAll("'", "''")}'`;

/**
 * Sections du domaine de la messe qui n'en sont pas des textes, en motifs GLOB : les en-têtes ; l'ordinaire
 * brut (`__preamble`), plein de conditions, que la recherche lit une fois composé (`ordinary.ts`) ; et
 * l'office que onze fichiers portent aussi (sainte Marthe, propres locaux).
 */
const SKIPPED_SECTIONS = [
  ...['Officium', 'Rank*', 'Rule', 'Name', 'Missa', '__preamble'],
  ...['Invit*', 'Hymnus*', 'Ant *', 'Versum*', 'Responsory*', 'Nocturn*', 'Capitulum*'],
  ...['Lectio[1-9]*', 'Lectio M*', 'Lectio Prima'],
];

/** Sections de la messe dans les communs « C<n> », rangés avec l'office. */
const COMMUNE_SECTIONS = [
  ...['Introitus', 'Oratio', 'Lectio', 'Graduale', 'GradualeP', 'Tractus', 'Sequentia'],
  ...['Evangelium', 'Offertorium', 'Secreta', 'Communio', 'Postcommunio'],
];

/** Textes de la messe : son domaine, et les communs qu'elle lit dans celui de l'office. */
const PASSAGE_SCOPE = `(
  (domain = 'missa' AND ${SKIPPED_SECTIONS.map((glob) => `section NOT GLOB ${quoteSql(glob)}`).join(' AND ')})
  OR (domain = 'horas' AND file GLOB 'Commune/C[0-9]*'
    AND section IN (${COMMUNE_SECTIONS.map(quoteSql).join(', ')}))
)`;

/** Titre d'un formulaire : [Officium], sinon le premier champ de [Rank] (113 fichiers, dont le 8 décembre). */
const TITLE_SCOPE = `(domain = 'missa' OR (domain = 'horas' AND file GLOB 'Commune/C[0-9]*')) AND (
  section = 'Officium'
  OR (section = 'Rank' AND NOT EXISTS (
    SELECT 1 FROM content.texts AS other WHERE other.domain = text.domain AND other.file = text.file
      AND other.section = 'Officium' AND other.language = 'la'))
)`;

const TITLE_TEXT = "substr(content, 1, instr(content || ';;', ';;') - 1)";

/** Un index sans contenu : les textes restent dans la base, il ne garde que leurs mots. */
const CREATE_INDEX = `CREATE VIRTUAL TABLE passages USING fts5(
  title, body, content = '', tokenize = "unicode61 remove_diacritics 2"
)`;

const insertSlice = (first: number, last: number) => `BEGIN;
INSERT INTO passages (rowid, title, body)
SELECT id, '', ${foldSql('content')} FROM content.texts
WHERE id BETWEEN ${first} AND ${last} AND language = 'la' AND ${PASSAGE_SCOPE};
INSERT INTO passages (rowid, title, body)
SELECT id, ${foldSql(TITLE_TEXT)}, '' FROM content.texts AS text
WHERE id BETWEEN ${first} AND ${last} AND language = 'la' AND ${TITLE_SCOPE};
COMMIT`;

/** Arrêt demandé : la base a changé, ou l'app se ferme. */
type StopSignal = { readonly aborted: boolean };

export type SearchIndexInput = {
  readonly folder: SearchFolder;
  /** Chemin du fichier de la base de contenu (`readContentPath`). */
  readonly contentPath: string;
  readonly signal: StopSignal;
};

/** Chemin de la base ouverte, demandé à SQLite lui-même. */
export function readContentPath(rows: SqlRows): string {
  const path = rows.all('PRAGMA database_list').find(({ name }) => name === 'main')?.file;
  if (typeof path !== 'string' || path === '') throw new Error('La base de contenu n’a pas de fichier.');
  return path;
}

/** Nom de l'index d'une base : « contenu-<MD5>.db » donne « recherche-contenu-<MD5>-v2.db ». */
export function makeIndexFileName(contentPath: string): string {
  const fileName = contentPath.split(/[/\\]/).at(-1) ?? '';
  return `recherche-${fileName.replace(/\.[^.]*$/, '')}-v${INDEX_VERSION}.db`;
}

async function readTextRange(database: SearchDatabase): Promise<{ first: number; last: number }> {
  const [row] = await database.all(`SELECT min(id) AS first, max(id) AS last FROM content.texts
WHERE domain = 'missa' OR (domain = 'horas' AND file GLOB 'Commune/C[0-9]*')`);
  if (typeof row?.first !== 'number' || typeof row.last !== 'number') throw new Error('Base sans texte.');
  return { first: row.first, last: row.last };
}

/** Remplit l'index. Faux si l'arrêt a été demandé avant la fin. */
async function fillIndex(
  database: SearchDatabase,
  { contentPath, signal }: SearchIndexInput,
): Promise<boolean> {
  // Sans journal : un fichier provisoire n'a rien à défaire, on l'efface.
  await database.execute(`PRAGMA main.journal_mode = OFF; PRAGMA main.synchronous = OFF;
ATTACH ${quoteSql(contentPath)} AS content; ${CREATE_INDEX}`);
  const { first, last } = await readTextRange(database);
  for (let start = first; start <= last; start += SLICE_SIZE) {
    if (signal.aborted) return false;
    await database.execute(insertSlice(start, start + SLICE_SIZE - 1));
  }
  // Cette écriture-ci est synchrone : elle pousse aussi les précédentes sur le disque, avant le nom final.
  await database.execute(`PRAGMA main.synchronous = FULL; PRAGMA main.user_version = ${INDEX_VERSION}`);
  return true;
}

/** Construit l'index sous un nom provisoire, puis le nomme. Rien ne reste d'un essai manqué. */
async function buildIndex(input: SearchIndexInput, name: string): Promise<boolean> {
  const { folder } = input;
  const partialName = name + PARTIAL_SUFFIX;
  let isComplete = false;
  const database = await folder.open(partialName);
  try {
    isComplete = await fillIndex(database, input);
  } finally {
    await database.close();
    if (!isComplete) folder.remove(partialName);
  }
  if (isComplete) folder.rename(partialName, name);
  return isComplete;
}

/**
 * Ouvre l'index de la base de contenu, après l'avoir construit s'il manque. Les index d'autres bases et les
 * restes d'un essai coupé sont effacés. Un seul appel à la fois pour un même dossier.
 * @returns Connexion en lecture, avec la base de contenu sous le nom `content` ; `null` si l'arrêt a été
 *   demandé.
 */
export async function openSearchIndex(input: SearchIndexInput): Promise<SearchDatabase | null> {
  const { folder, contentPath, signal } = input;
  const name = makeIndexFileName(contentPath);
  for (const other of folder.list().filter((file) => file !== name)) folder.remove(other);
  if (!folder.list().includes(name) && !(await buildIndex(input, name))) return null;
  const database = await folder.open(name);
  if (!signal.aborted) {
    await database.execute(`ATTACH ${quoteSql(contentPath)} AS content; PRAGMA query_only = 1`);
    return database;
  }
  await database.close();
  return null;
}

/** Efface l'index, tous les fichiers du dossier compris. */
export function removeSearchIndex(folder: SearchFolder): void {
  for (const name of folder.list()) folder.remove(name);
}
