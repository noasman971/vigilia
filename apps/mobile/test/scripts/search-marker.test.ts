// Essai E1 (ADR 0013, section 10) : le contrôle de la recherche. Si l'outil ne trouve pas ce qu'on lui cache ici, son
// « introuvable » sur les fichiers d'un téléphone (essai E2) ne prouve rien.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DIARY_CONTENT } from '../../src/companion/diary-secrets.ts';
import { BOX_FORMAT, sealText } from '../../src/confession/sealed-box.ts';
import { createVaultBase } from '../../src/confession/vault-base.ts';
import { createFakeAndroidPhone } from '../confession/fake-device-guard.ts';
import { createTemporaryFile } from '../confession/fake-phone.ts';
import { nodeCipher } from '../confession/node-cipher.ts';

const SCRIPT = fileURLToPath(new URL('../../scripts/search-marker.mjs', import.meta.url));
const MARKER = 'TEMOIN-7Q2X-ORANGE';
const VAULT = 'files/vault/vault.db';
/** Autour de ce qu'on cache : rien ne commence ni ne finit au bon endroit. */
const NOISE = Buffer.from([0, 7, 255, 34, 65]);

let root: string;
beforeEach(() => void (root = mkdtempSync(join(tmpdir(), 'vigilia-recherche-'))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

function put(folder: 'vide' | 'apres', path: string, bytes: string | Uint8Array): void {
  const target = join(root, folder, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, bytes);
}

function search(...options: string[]) {
  mkdirSync(join(root, 'vide'), { recursive: true });
  mkdirSync(join(root, 'apres'), { recursive: true });
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [SCRIPT, join(root, 'vide'), join(root, 'apres'), ...options],
    { encoding: 'utf8' },
  );
  return { status, output: stdout + stderr };
}

/** Fichiers où l'outil dit avoir trouvé, et non ceux qu'il a seulement lus. */
const listFound = (output: string, what: string) =>
  [
    ...new Set(
      [...output.matchAll(new RegExp(`^${what} trouvée \\(.+\\) : (.+)$`, 'gmu'))].map((line) => line[1]),
    ),
  ].sort();
const listPaths = (forms: object) =>
  Object.keys(forms)
    .map((name) => `files/${name}.bin`)
    .sort();

/** Un vrai coffre, scellé par le code de l'app, et sa clé. */
async function putVault(): Promise<Uint8Array> {
  const phone = createTemporaryFile();
  try {
    const key = await nodeCipher.createKey();
    const box = await sealText(nodeCipher, key, JSON.stringify({ notes: MARKER }));
    createVaultBase(phone.file).write({ format: BOX_FORMAT, wrappedKey: new Uint8Array(200).fill(3), box });
    put('apres', VAULT, readFileSync(phone.path));
    return key;
  } finally {
    phone.remove();
  }
}

/** `bytes` en base64, au milieu d'autres octets : `shift` change toutes ses lettres. */
const inBase64 = (bytes: Uint8Array, shift: number) =>
  Buffer.concat([Buffer.alloc(shift, 200), bytes, Buffer.alloc(5, 90)]).toString('base64');

/** Coupée en lignes, comme `Base64.DEFAULT` d'Android le fait tous les 76 caractères. */
const inLines = (text: string, length: number, end: string) =>
  text.replace(new RegExp(`.{${length}}`, 'gu'), (line) => line + end);

describe('E1 : tout ce qui est caché est trouvé', () => {
  test('la phrase témoin, sous chaque écriture', () => {
    const text = Buffer.from(MARKER);
    const wide = Buffer.from(MARKER, 'utf16le');
    const forms = {
      utf8: text,
      utf16le: wide,
      utf16be: Buffer.from(wide).swap16(),
      hexa: text.toString('hex'),
      'hexa-majuscules': text.toString('hex').toUpperCase(),
      base64_0: inBase64(text, 0),
      base64_1: inBase64(text, 1),
      base64_2: inBase64(text, 2),
      'base64-coupee': Buffer.alloc(90, 200).toString('base64') + inLines(inBase64(text, 1), 7, '\n'),
      'base64-large': Buffer.from(inBase64(text, 2), 'utf16le'),
      'base64-deux-fois': inBase64(Buffer.from(inBase64(text, 1)), 2),
    };
    for (const [name, hidden] of Object.entries(forms))
      put('apres', `files/${name}.bin`, Buffer.concat([NOISE, Buffer.from(hidden), NOISE]));
    const { status, output } = search();
    expect(status).toBe(1);
    expect(listFound(output, 'Phrase témoin')).toEqual(listPaths(forms));
  });

  test('la clé du bloc, en octets, en hexadécimal et en base64, seule ou au milieu d’autre chose', async () => {
    const key = await putVault();
    const hex = Buffer.from(key).toString('hex');
    const base64 = Buffer.from(key).toString('base64');
    const forms = {
      octets: key,
      hexa: hex,
      'hexa-majuscules': hex.toUpperCase(),
      base64,
      'base64-url': Buffer.from(key).toString('base64url'),
      entree: JSON.stringify({ format: 1, key: base64 }),
      base64_1: inBase64(key, 1),
      base64_2: inBase64(key, 2),
      'entree-utf16le': Buffer.from(JSON.stringify({ key: base64 }), 'utf16le'),
      'entree-utf16be': Buffer.from(JSON.stringify({ key: base64 }), 'utf16le').swap16(),
      'hexa-utf16': Buffer.from(hex, 'utf16le'),
      'base64-coupee': inLines(inBase64(key, 1), 20, '\n'),
      'base64-coupee-crlf': inLines(inBase64(key, 2), 20, '\r\n'),
      'base64-coupee-xml': inLines(inBase64(key, 2), 20, '&#10;'),
      'base64-coupee-json': inLines(inBase64(key, 2), 20, '\\n'),
      'entree-deux-fois': inBase64(Buffer.from(JSON.stringify({ key: base64 })), 1),
    };
    for (const [name, hidden] of Object.entries(forms))
      put('apres', `files/${name}.bin`, Buffer.concat([NOISE, Buffer.from(hidden), NOISE]));
    const { status, output } = search();
    expect(status).toBe(1);
    expect(listFound(output, 'Clé du coffre')).toEqual(listPaths(forms));
    expect(listFound(output, 'Phrase témoin')).toEqual([]);
    for (const secret of [hex, base64]) expect(output).not.toContain(secret);
  });

  test('une autre phrase, donnée en option', () => {
    put('apres', 'a.xml', 'du texte, UNE AUTRE PHRASE, du texte');
    expect(search().status).toBe(0);
    expect(search('--temoin', 'UNE AUTRE PHRASE').status).toBe(1);
  });
});

describe('ce que l’app écrit', () => {
  test('un vrai coffre d’Android : phrase et clé introuvables ; avec l’ancienne copie en clair, trouvée', async () => {
    const phone = createFakeAndroidPhone();
    try {
      const vault = phone.startWith(DIARY_CONTENT);
      await vault.open();
      const note = { id: 'n1', kind: 'Note', date: '29 décembre', text: MARKER, isDone: false };
      expect(await vault.seal({ faults: {}, lastConfession: '', notebook: [note] })).toEqual({
        isKept: true,
      });
      mkdirSync(join(root, 'apres/files'), { recursive: true });
      cpSync(phone.directory, join(root, 'apres/files/vault'), { recursive: true });
    } finally {
      phone.remove();
    }
    put('vide', 'files/deja-la.xml', 'reste');
    put('apres', 'files/deja-la.xml', 'reste');
    put('apres', 'files/preferences.xml', '<map />');
    const clean = search();
    expect(clean.output).toContain('Bloc du coffre : 4124 octets');
    expect(clean.output).toContain('files/preferences.xml');
    expect(clean.output).not.toContain('files/deja-la.xml');
    expect(clean.status).toBe(0);

    put('apres', 'files/preferences.xml', `<map>${MARKER}</map>`);
    expect(search().status).toBe(1);
  });

  test('sans coffre : il dit n’avoir cherché que la phrase', () => {
    put('apres', 'a.xml', 'rien');
    const { status, output } = search();
    expect(status).toBe(0);
    expect(output).toContain('Pas de vault.db');
  });
});

describe('ce qui empêche de conclure n’est jamais un « introuvable »', () => {
  test('dossier absent, ou sans un seul fichier', () => {
    expect(search().status).toBe(2);
    rmSync(join(root, 'vide'), { recursive: true });
    const missing = spawnSync(process.execPath, [SCRIPT, join(root, 'vide'), join(root, 'apres')]);
    expect(missing.status).toBe(2);
  });

  test('coffre qui ne se lit pas', () => {
    put('apres', VAULT, Buffer.alloc(8_192, 7));
    expect(search().status).toBe(2);
  });
});
