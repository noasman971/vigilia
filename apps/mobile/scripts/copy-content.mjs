/**
 * Copie les textes dans les actifs de l'app (Metro connaît l'extension .db, pas .sqlite) ; rien n'est versionné.
 *
 * - content/build/public.sqlite vers assets/content/contenu.db. Seule une base publique, au schéma que lit l'app,
 *   peut entrer dans l'app.
 * - content/build/bibliotheque.sqlite, les textes au statut publiable (« npm run contenu:bibliotheque »), vers
 *   assets/content/bibliotheque.db. Absente, elle est remplacée par une bibliothèque vide. Avec « --prive », celle de
 *   content/private, avec tous les textes (« npm run contenu:bibliotheque -- --prive ») : pour un essai sur son propre
 *   téléphone, jamais pour une app diffusée. Une fois en place, un lancement sans option est refusé : il l'effacerait.
 *   « --publique » remet la bibliothèque publique.
 * - livres.sqlite, les livres à lire, vers assets/content/livres.db, avec les mêmes règles : une base à part, pour qu'un livre
 *   ajouté ne réinstalle pas les Bibles sur le téléphone.
 *
 * Tout se contrôle avant la première copie : l'app n'a jamais les Bibles d'une version et les livres d'une autre.
 *
 * Lancé avant « expo start » et avant tout « expo export » : sans ces fichiers, Metro échoue sans dire quoi
 * faire.
 *
 * Usage : node scripts/copy-content.mjs [--prive | --publique] [source] [destination]
 * Avec une source, seule la base de contenu est copiée.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const toPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SCHEMA_FILE = toPath('../../../packages/content-schema/src/database-schema.ts');
const LIBRARY_SCHEMA_FILE = toPath('../../../packages/content-schema/src/library-schema.ts');
/** Bases de textes, au même schéma, et leurs mots dans les messages : [publique, privée]. */
const TEXT_BASES = [
  {
    file: 'bibliotheque',
    names: ['Bibliothèque publique', 'Bibliothèque privée'],
    empty: 'Bibliothèque vide',
    refused: 'Bibliothèque refusée',
    missing: 'Bibliothèque privée absente',
  },
  {
    file: 'livres',
    names: ['Livres publics', 'Livres privés'],
    empty: 'Aucun livre',
    refused: 'Livres refusés',
    missing: 'Livres privés absents',
  },
].map((base) => ({ ...base, destination: toPath(`../assets/content/${base.file}.db`) }));

const OPTIONS = ['--prive', '--publique'];
/** Recopiés de packages/content-schema/src/rights-status.ts, que Node 22.14 ne charge pas ; un test les compare. */
const PUBLISHABLE_RIGHTS_STATUSES = ['libre', 'licence_ouverte'];
const options = process.argv.slice(2).filter((argument) => argument.startsWith('--'));
const paths = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const isPrivate = options.includes('--prive');
const isPublicForced = options.includes('--publique');
const [
  source = toPath('../../../content/build/public.sqlite'),
  destination = toPath('../assets/content/contenu.db'),
] = paths;

/** Refuse une option mal écrite, et les deux à la fois : dans le doute, les textes privés n'entrent pas dans l'app. */
function assertOptions() {
  const unknown = options.filter((option) => !OPTIONS.includes(option));
  if (unknown.length > 0) {
    throw new Error(`Option inconnue : ${unknown.join(' ')}. Options : ${OPTIONS.join(' ou ')}.`);
  }
  if (isPrivate && isPublicForced)
    throw new Error("« --prive » et « --publique » se contredisent : garder l'une.");
}

/** Valeur lue dans le texte d'un schéma : Node 22.14 ne charge pas un .ts sans option. */
function readSchemaText(file, pattern) {
  const match = pattern.exec(readFileSync(file, 'utf8'));
  if (match === null) throw new Error(`Schéma introuvable dans ${file}.`);
  return match[1];
}

const readContentVersion = () =>
  Number(readSchemaText(SCHEMA_FILE, /^export const CONTENT_DATABASE_SCHEMA_VERSION = (\d+);$/m));
const readLibraryVersion = () =>
  Number(readSchemaText(LIBRARY_SCHEMA_FILE, /^export const LIBRARY_DATABASE_SCHEMA_VERSION = (\d+);$/m));
const readLibrarySchema = () =>
  readSchemaText(LIBRARY_SCHEMA_FILE, /^export const LIBRARY_DATABASE_SCHEMA = `([^`]*)`;$/m);

/** Genre (« public » ou « private ») et version d'une base, d'après sa table `metadata`. */
function describeDatabase(path, kindName) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return {
      kind: database.prepare('SELECT value FROM metadata WHERE name = ?').get(kindName)?.value,
      version: database.prepare('PRAGMA user_version').get()?.user_version,
    };
  } finally {
    database.close();
  }
}

/** Refuse une base absente, privée, ou d'un autre schéma. */
function assertPublishable(path) {
  if (!existsSync(path)) throw new Error("Base absente. Lancez d'abord : npm run contenu");
  const { kind, version } = describeDatabase(path, 'database_kind');
  if (kind !== 'public') throw new Error(`Base refusée : genre « ${kind} », attendu « public » (${path}).`);
  const expected = readContentVersion();
  if (version !== expected) {
    throw new Error(`Base au schéma ${version}, attendu ${expected}. Relancez : npm run contenu`);
  }
}

const hashFile = (path) => createHash('md5').update(readFileSync(path)).digest('hex');

function isSameFile(first, second) {
  if (!existsSync(second) || statSync(first).size !== statSync(second).size) return false;
  return hashFile(first) === hashFile(second);
}

/** Copie un fichier, sauf s'il est déjà le même. */
function copyDatabase(from, to, label) {
  if (isSameFile(from, to)) {
    console.log(`${label} déjà à jour.`);
    return;
  }
  mkdirSync(dirname(to), { recursive: true });
  // Copie puis renommage : Metro ne lit jamais un fichier à moitié écrit.
  copyFileSync(from, `${to}.tmp`);
  renameSync(`${to}.tmp`, to);
  console.log(`${label} : copie faite, ${statSync(to).size} octets.`);
}

/** Base valide et vide : les écrans disent ce qui manque. */
function createEmptyLibrary(path) {
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
  const database = new DatabaseSync(path);
  try {
    database.exec(`PRAGMA journal_mode = OFF; BEGIN; ${readLibrarySchema()};
      INSERT INTO metadata (name, value) VALUES ('kind', 'public');
      PRAGMA user_version = ${readLibraryVersion()}; COMMIT;`);
  } finally {
    database.close();
  }
}

/** Statuts des Bibles et des sources d'une base. */
function readLibraryStatuses(path) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const bibles = database.prepare('SELECT rights_status FROM bibles').all();
    const row = database.prepare("SELECT content FROM documents WHERE name = 'sources'").get();
    const sources = row === undefined ? [] : JSON.parse(row.content);
    return [...bibles.map((bible) => bible.rights_status), ...sources.map((source) => source.rightsStatus)];
  } finally {
    database.close();
  }
}

/** Refuse un texte sans droit de publication : une bibliothèque « publique » a pu être faite avec d'autres règles. */
function assertPublishableTexts(path, refused, rebuildCommand) {
  const closed = readLibraryStatuses(path).filter((status) => !PUBLISHABLE_RIGHTS_STATUSES.includes(status));
  if (closed.length === 0) return;
  const statuses = [...new Set(closed)].map((status) => `« ${status} »`).join(', ');
  throw new Error(`${refused} : textes au statut ${statuses} (${path}). Relancez : ${rebuildCommand}`);
}

/** Refuse une base d'un autre schéma, et une base privée sans « --prive ». */
function assertLibrary(path, refused, rebuildCommand) {
  const { kind, version } = describeDatabase(path, 'kind');
  if (kind !== 'public' && !(kind === 'private' && isPrivate)) {
    throw new Error(`${refused} : genre « ${kind} », attendu « public » (${path}).`);
  }
  const expected = readLibraryVersion();
  if (version !== expected) {
    throw new Error(`${refused} : schéma ${version}, attendu ${expected}. Relancez : ${rebuildCommand}`);
  }
  if (kind === 'public') assertPublishableTexts(path, refused, rebuildCommand);
}

/** Vrai si l'app a déjà cette base en version privée. Un fichier illisible n'est pas à garder. */
function isPrivateInstalled({ destination }) {
  if (!existsSync(destination)) return false;
  try {
    return describeDatabase(destination, 'kind').kind === 'private';
  } catch {
    return false;
  }
}

/** Refuse d'effacer les textes de l'essai privé sans qu'on le demande. */
function assertPrivateTextsKept() {
  if (isPrivate || isPublicForced || !TEXT_BASES.some(isPrivateInstalled)) return;
  throw new Error(
    [
      "L'app a la bibliothèque privée (toutes les Bibles, les méditations) : ce lancement l'effacerait. Elle reste en place.",
      "- La garder et lancer l'app : npm run start:prive -w @vigilia/mobile",
      '- Remettre la version publique : npm run contenu:app -- --publique',
    ].join('\n'),
  );
}

/**
 * Contrôle une base de textes.
 * @returns La copie à faire, une fois toutes les bases contrôlées.
 */
function planCopy({ file, names, empty, refused, missing, destination }) {
  const path = toPath(`../../../content/${isPrivate ? 'private' : 'build'}/${file}.sqlite`);
  const rebuildCommand = `npm run contenu:bibliotheque${isPrivate ? ' -- --prive' : ''}`;
  if (existsSync(path)) {
    assertLibrary(path, refused, rebuildCommand);
    return () => copyDatabase(path, destination, names[isPrivate ? 1 : 0]);
  }
  if (isPrivate) throw new Error(`${missing}. Lancez d'abord : ${rebuildCommand}`);
  return () => {
    const temporary = `${destination}.vide`;
    createEmptyLibrary(temporary);
    try {
      copyDatabase(temporary, destination, `${empty} (pour la remplir : ${rebuildCommand})`);
    } finally {
      rmSync(temporary, { force: true });
    }
  };
}

function planTextCopies() {
  assertPrivateTextsKept();
  return TEXT_BASES.map(planCopy);
}

try {
  assertOptions();
  assertPublishable(source);
  const textCopies = paths.length === 0 ? planTextCopies() : [];
  copyDatabase(source, destination, "Base de l'app");
  for (const copy of textCopies) copy();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
