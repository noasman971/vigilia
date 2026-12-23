/**
 * Copie la base publique dans les actifs de l'app : content/build/public.sqlite vers
 * assets/content/contenu.db (Metro connaît l'extension .db, pas .sqlite). La copie n'est pas versionnée.
 *
 * Lancé avant « expo start » et avant tout « expo export » : sans ce fichier, Metro échoue sans dire quoi
 * faire. Seule une base publique, au schéma que lit l'app, peut entrer dans l'app.
 *
 * Usage : node scripts/copy-content.mjs [source] [destination]
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const toPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SCHEMA_FILE = toPath('../../../packages/content-schema/src/database-schema.ts');
const [
  source = toPath('../../../content/build/public.sqlite'),
  destination = toPath('../assets/content/contenu.db'),
] = process.argv.slice(2);

/** Version du schéma, lue dans le texte du fichier : Node 22.14 ne charge pas un .ts sans option. */
function readExpectedSchemaVersion() {
  const match = /^export const CONTENT_DATABASE_SCHEMA_VERSION = (\d+);$/m.exec(
    readFileSync(SCHEMA_FILE, 'utf8'),
  );
  if (match === null) throw new Error(`Version du schéma introuvable dans ${SCHEMA_FILE}.`);
  return Number(match[1]);
}

/** Genre (publique ou privée) et version de la base source. */
function describeDatabase(path) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    return {
      kind: database.prepare("SELECT value FROM metadata WHERE name = 'database_kind'").get()?.value,
      version: database.prepare('PRAGMA user_version').get()?.user_version,
    };
  } finally {
    database.close();
  }
}

/** Refuse une base absente, privée, ou d'un autre schéma. */
function assertPublishable(path) {
  if (!existsSync(path)) throw new Error("Base absente. Lancez d'abord : npm run contenu");
  const { kind, version } = describeDatabase(path);
  if (kind !== 'public') throw new Error(`Base refusée : genre « ${kind} », attendu « public » (${path}).`);
  const expected = readExpectedSchemaVersion();
  if (version !== expected) {
    throw new Error(`Base au schéma ${version}, attendu ${expected}. Relancez : npm run contenu`);
  }
}

const hashFile = (path) => createHash('md5').update(readFileSync(path)).digest('hex');

function isSameFile(first, second) {
  if (!existsSync(second) || statSync(first).size !== statSync(second).size) return false;
  return hashFile(first) === hashFile(second);
}

try {
  assertPublishable(source);
  if (isSameFile(source, destination)) {
    console.log("Base de l'app déjà à jour.");
  } else {
    mkdirSync(dirname(destination), { recursive: true });
    // Copie puis renommage : Metro ne lit jamais un fichier à moitié écrit.
    copyFileSync(source, `${destination}.tmp`);
    renameSync(`${destination}.tmp`, destination);
    console.log(`Base copiée dans l'app : ${statSync(destination).size} octets.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
