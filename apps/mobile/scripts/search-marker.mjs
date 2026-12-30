/**
 * Cherche, dans les fichiers pris sur un téléphone d'essai, ce que le coffre ne doit laisser nulle part (ADR 0013,
 * section 10, essais E1, E2 et E7) : une phrase témoin écrite dans une note, et la clé qui ouvre `vault.db`.
 *
 * Usage, depuis apps/mobile : node scripts/search-marker.mjs <vide> <apres> [--temoin <phrase>]
 * <vide> : les fichiers de l'app avant la première note. <apres> : les mêmes, ensuite. Deux dossiers, archives ouvertes.
 *
 * La phrase se cherche dans tous les fichiers d'<apres>, en UTF-8 et en UTF-16. La clé se cherche dans ceux qui sont nouveaux
 * ou changés : chaque suite de 32 octets y est essayée sur le bloc. L'une et l'autre, dans le fichier tel quel, puis dans ce que
 * rendent son hexadécimal et sa base64, une ou deux fois de suite, en UTF-8 ou en UTF-16, même coupés en lignes.
 *
 * Code 0 : introuvable. 1 : trouvé. 2 : la recherche n'a pas pu se faire, et ne prouve rien.
 * Ne montre jamais une clé, ni ce qui entoure la phrase.
 * Ne voit pas : ce qu'un fichier a compressé ou chiffré, un codage à trois étages, un « % » d'adresse au milieu de la base64.
 */
import { Buffer } from 'node:buffer';
import { createDecipheriv } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const HEX = '0123456789abcdefABCDEF';
/** Les deux alphabets de la base64. */
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/-_';
/** Codages défaits l'un dans l'autre : une entrée JSON porte la clé en base64, et peut être codée à son tour. */
const MAX_DEPTH = 2;
/** Le contenu du coffre est un objet JSON. */
const FIRST_BYTE = '{'.charCodeAt(0);

class SearchError extends Error {}

/** Chemins de tous les fichiers, avec « / », quel que soit le poste. */
function listFiles(folder) {
  if (!existsSync(folder)) throw new SearchError(`Dossier introuvable : ${folder}`);
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/** Écritures de la phrase témoin. Hexadécimal et base64 : `listReadings` les défait. */
function listMarkerForms(marker) {
  const little = Buffer.from(marker, 'utf16le');
  return [Buffer.from(marker), little, Buffer.from(little).swap16()];
}

/** Lit le bloc du coffre. `null` : pas de coffre. */
function readBox(folder, files) {
  const path = files.find((file) => file.endsWith('vault/vault.db'));
  if (path === undefined) return null;
  let database;
  try {
    database = new DatabaseSync(join(folder, path), { readOnly: true });
    const { format, box } = database.prepare('SELECT format, box FROM vault').get();
    return { format, bytes: Buffer.from(box) };
  } catch {
    throw new SearchError(`${path} ne se lit pas : la clé ne peut pas être cherchée.`);
  } finally {
    database?.close();
  }
}

/** Rend de quoi essayer une clé sur ce bloc. */
function createKeyTrial({ format, bytes }) {
  const nonce = bytes.subarray(0, NONCE_BYTES);
  const sealed = bytes.subarray(NONCE_BYTES, -TAG_BYTES);
  // AES-GCM chiffre comme AES-CTR, à partir du compteur 2 : un seul octet écarte presque toutes les mauvaises clés.
  const counter = Buffer.concat([nonce, Buffer.from([0, 0, 0, 2])]);
  const start = sealed.subarray(0, 1);
  return (key) => {
    if (createDecipheriv('aes-256-ctr', key, counter).update(start)[0] !== FIRST_BYTE) return false;
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(`vigilia-vault/${format}`)).setAuthTag(bytes.subarray(-TAG_BYTES));
    decipher.update(sealed);
    try {
      decipher.final();
      return true;
    } catch {
      return false;
    }
  };
}

/**
 * Ôte ce qui coupe un texte codé : l'octet nul d'un UTF-16, puis les fins de ligne, telles quelles ou écrites comme en JSON et
 * en XML. Android coupe sa base64 tous les 76 caractères, et son JSON écrit « \/ » pour « / ».
 */
const joinPieces = (bytes) =>
  bytes
    .toString('latin1')
    .replaceAll('\0', '')
    .replace(/[\r\n]|\\[rn]|\\(?=\/)|&#(?:1[03]|x[aAdD]);/g, '');

/** Suites d'au moins `length` lettres d'un alphabet. */
function* listRuns(text, alphabet, length) {
  const isLetter = new Uint8Array(256);
  for (const letter of alphabet) isLetter[letter.charCodeAt(0)] = 1;
  let start = 0;
  for (let index = 0; index <= text.length; index += 1) {
    if (index < text.length && isLetter[text.charCodeAt(index)] === 1) continue;
    if (index - start >= length) yield text.slice(start, index);
    start = index + 1;
  }
}

/**
 * Les octets tels quels, puis ce que donnent leurs suites d'hexadécimal et de base64, lues depuis chaque départ possible, et de
 * nouveau dans ce qu'elles donnent.
 * @param size Octets cherchés : une suite plus courte ne peut pas les porter.
 */
function* listReadings(bytes, size, depth = 0, name = 'octets') {
  yield { name, bytes };
  if (depth === MAX_DEPTH) return;
  const text = joinPieces(bytes);
  const inside = depth === 0 ? '' : ` dans ${name}`;
  for (const run of listRuns(text, HEX, size * 2))
    for (const shift of [0, 1])
      yield* listReadings(Buffer.from(run.slice(shift), 'hex'), size, depth + 1, `hexadécimal${inside}`);
  for (const run of listRuns(text, BASE64, Math.ceil((size * 8) / 6)))
    for (const shift of [0, 1, 2, 3])
      yield* listReadings(Buffer.from(run.slice(shift), 'base64'), size, depth + 1, `base64${inside}`);
}

/** Écriture où se trouve la phrase, ou `null`. */
function findMarker(bytes, forms) {
  for (const reading of listReadings(bytes, forms[0].length))
    if (forms.some((form) => reading.bytes.includes(form))) return reading.name;
  return null;
}

/** Écriture où se trouve la clé, ou `null`. */
function findKey(bytes, isKey) {
  for (const reading of listReadings(bytes, KEY_BYTES))
    for (let start = 0; start + KEY_BYTES <= reading.bytes.length; start += 1)
      if (isKey(reading.bytes.subarray(start, start + KEY_BYTES))) return reading.name;
  return null;
}

function search(before, after, marker) {
  const known = new Set(listFiles(before));
  const files = listFiles(after);
  if (files.length === 0) throw new SearchError(`Aucun fichier dans ${after}.`);
  const isChanged = (path, bytes) => !known.has(path) || !readFileSync(join(before, path)).equals(bytes);
  const markerForms = listMarkerForms(marker);
  const box = readBox(after, files);
  const isKey = box === null ? null : createKeyTrial(box);
  const changed = [];
  const found = [];
  for (const path of files) {
    const bytes = readFileSync(join(after, path));
    const markerForm = findMarker(bytes, markerForms);
    if (markerForm !== null) found.push(`Phrase témoin trouvée (${markerForm}) : ${path}`);
    if (!isChanged(path, bytes)) continue;
    changed.push(path);
    const keyForm = isKey === null ? null : findKey(bytes, isKey);
    if (keyForm !== null) found.push(`Clé du coffre trouvée (${keyForm}) : ${path}`);
  }
  return { files, changed, box, found };
}

function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { temoin: { type: 'string', default: 'TEMOIN-7Q2X-ORANGE' } },
  });
  if (positionals.length !== 2 || values.temoin === '')
    throw new SearchError('Usage : node scripts/search-marker.mjs <vide> <apres> [--temoin <phrase>]');
  const { files, changed, box, found } = search(...positionals, values.temoin);
  console.log(`Fichiers lus : ${files.length}. Nouveaux ou changés : ${changed.length}.`);
  for (const path of changed) console.log(`  ${path}`);
  console.log(
    box === null
      ? 'Pas de vault.db : seule la phrase témoin a été cherchée.'
      : `Bloc du coffre : ${box.bytes.length} octets.`,
  );
  for (const line of found) console.log(line);
  if (found.length === 0) console.log(box === null ? 'Phrase introuvable.' : 'Phrase et clé introuvables.');
  return found.length === 0 ? 0 : 1;
}

try {
  process.exitCode = run();
} catch (error) {
  // Une erreur imprévue pourrait citer un fichier du téléphone : son nom suffit.
  console.error(
    error instanceof SearchError ? error.message : `Recherche arrêtée : ${error?.name ?? 'erreur'}.`,
  );
  process.exitCode = 2;
}
