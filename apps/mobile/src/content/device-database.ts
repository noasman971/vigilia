/** Une base livrée avec l'app sur ce téléphone : actif, dossier des documents et `expo-sqlite`. */
import { Asset } from 'expo-asset';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import type { ClosableDatabase } from './content-state';
import {
  SQLITE_HEADER_BYTES,
  type ContentFolder,
  type DatabaseIdentity,
  type EmbeddedContent,
  type InstallPorts,
} from './install-content';
import type { ContentConnection } from './read-only-rows';

/** Base livrée avec l'app. */
export type EmbeddedDatabase<Database> = {
  readonly identity: DatabaseIdentity;
  /** Ce que rend `require` ; Metro en donne le MD5 (`Asset.hash`). */
  readonly asset: number;
  /** Contrôle la base et la rend prête à lire ; lève une erreur pour la refuser. */
  open(connection: ContentConnection, name: string): Database;
};

function readStart(file: File, length: number): Uint8Array {
  const handle = file.open(FileMode.ReadOnly);
  try {
    return handle.readBytesSync(length);
  } finally {
    handle.close();
  }
}

function createFolder(directory: Directory): ContentFolder {
  const at = (name: string) => new File(directory, name);
  return {
    prepare: () => directory.create({ intermediates: true, idempotent: true }),
    list: () => (directory.exists ? directory.list().map((entry) => entry.name) : []),
    size: (name) => (at(name).exists ? at(name).size : null),
    readStart: (name, length) => readStart(at(name), length),
    digest: (name) => at(name).digest('MD5'),
    rename: (from, to) => at(from).rename(to),
    remove: (name) => at(name).delete(),
    // iOS peut ne rien répondre (`nil`) : ne pas refuser l'installation pour autant.
    freeBytes: () => Paths.availableDiskSpace ?? Infinity,
  };
}

function createEmbeddedContent(module: number, directory: Directory): EmbeddedContent {
  const asset = Asset.fromModule(module);
  const md5 = asset.hash;
  if (md5 === null) throw new Error('Metro ne donne pas le MD5 de la base livrée.');
  // Nom choisi par expo-asset (AssetModule.kt, AssetModule.swift) : le fichier y grossit pendant la copie.
  const cached = new File(Paths.cache, `ExponentAsset-${md5}.${asset.type}`);
  return {
    md5,
    async fetch() {
      // Après un déplacement, expo-asset croit encore tenir le fichier : lui faire refaire la copie.
      if (asset.localUri !== null && !new File(asset.localUri).exists) {
        asset.localUri = null;
        asset.downloaded = false;
      }
      await asset.downloadAsync();
    },
    received: () =>
      cached.exists ? { bytes: cached.size, start: readStart(cached, SQLITE_HEADER_BYTES) } : null,
    async moveTo(name) {
      const target = new File(directory, name);
      // Déplacer évite d'écrire la base deux fois. Dans une app iOS, elle reste dans le paquet : copier.
      // Un objet neuf : `move` change le chemin de celui qu'il déplace.
      if (cached.exists) await new File(cached.uri).move(target);
      else if (asset.localUri !== null) await new File(asset.localUri).copy(target);
      else throw new Error("La base livrée avec l'app est introuvable.");
    },
    discard() {
      if (cached.exists) cached.delete();
    },
  };
}

/** Accès de l'app au téléphone, pour installer une base. Toutes vont dans le même dossier, chacune sous son préfixe. */
export function createDatabasePorts<Database extends ClosableDatabase>({
  identity,
  asset,
  open,
}: EmbeddedDatabase<Database>): InstallPorts<Database> {
  const directory = new Directory(Paths.document, 'contenu');
  return {
    identity,
    folder: createFolder(directory),
    embedded: createEmbeddedContent(asset, directory),
    // Connexion neuve : avec celle qu'expo-sqlite garde par chemin, un rechargement à chaud
    // recommencerait une transaction déjà ouverte.
    open: (name) => open(openDatabaseSync(name, { useNewConnection: true }, directory.uri), name),
  };
}
