// Téléphone simulé : un dossier, un cache, de la place, et des pannes. Les fichiers portent un vrai
// en-tête SQLite (taille d'une page, nombre de pages) et un vrai MD5 ; leur contenu ne veut rien dire.
import { createHash } from 'node:crypto';
import type { OpenContent } from '../../src/content/content-state.ts';
import {
  CONTENT_IDENTITY,
  makeDatabaseFileName,
  type DatabaseIdentity,
  type InstallPorts,
} from '../../src/content/install-content.ts';

const PAGE_SIZE = 512;
export const MEGABYTE = 1_000_000;

export const computeMd5 = (bytes: Uint8Array) => createHash('md5').update(bytes).digest('hex');

/** Faux fichier SQLite : en-tête juste, pages remplies d'une même valeur. */
export function makeDatabaseFile(fill: number, pageCount = 4): Uint8Array {
  const file = new Uint8Array(PAGE_SIZE * pageCount).fill(fill);
  file.set(new TextEncoder().encode('SQLite format 3\0'));
  const view = new DataView(file.buffer);
  view.setUint16(16, PAGE_SIZE);
  view.setUint32(28, pageCount);
  return file;
}

/** Panne : toute action du téléphone échoue après elle, ménage compris, comme si l'app avait été tuée. */
export class PowerCut extends Error {}

/** Ce qu'un essai peut changer. */
export type PhoneOptions = {
  readonly embedded: Uint8Array;
  /** Base livrée : celle de contenu par défaut. */
  readonly identity?: DatabaseIdentity;
  readonly files?: Readonly<Record<string, Uint8Array>>;
  readonly freeBytes?: number;
  /** Vrai : comme dans une app iOS, la base se copie depuis le paquet, sans passer par le cache. */
  readonly isBundled?: boolean;
};

const ALWAYS_OPENS = (): void => undefined;

export class FakePhone {
  readonly files: Map<string, Uint8Array>;
  /** Base en route dans le cache. */
  cached: Uint8Array | null = null;
  /** Place hors de ce que le cache et le dossier contiennent. */
  freeBytes: number;
  /** Actions faites, dans l'ordre. */
  readonly actions: string[] = [];
  /** Numéro de l'action devant laquelle le courant est coupé. */
  cutBefore = Infinity;
  /** Ce que le cache reçoit vraiment ; par défaut, la base livrée. */
  delivered: Uint8Array;
  /** Appelée à l'ouverture d'une base : lève une erreur pour la refuser. */
  onOpen: (name: string) => void = ALWAYS_OPENS;
  /** Bases ouvertes et non fermées. */
  readonly opened: string[] = [];
  readonly ports: InstallPorts;
  readonly currentName: string;
  readonly #options: PhoneOptions;

  constructor(options: PhoneOptions) {
    this.#options = options;
    this.files = new Map(Object.entries(options.files ?? {}));
    this.freeBytes = options.freeBytes ?? 200 * MEGABYTE;
    this.delivered = options.embedded;
    this.currentName = makeDatabaseFileName(
      options.identity ?? CONTENT_IDENTITY,
      computeMd5(options.embedded),
    );
    this.ports = this.#createPorts();
  }

  /** L'app redémarre : le courant est revenu, les fichiers sont restés tels quels. */
  restart(): void {
    this.cutBefore = Infinity;
    this.actions.length = 0;
    this.opened.length = 0;
  }

  /** Note une action, et coupe le courant si son tour est venu. */
  #act(action: string): void {
    if (this.actions.length + 1 >= this.cutBefore) throw new PowerCut(`coupure avant « ${action} »`);
    this.actions.push(action);
  }

  #read(name: string): Uint8Array {
    const file = this.files.get(name);
    if (file === undefined) throw new Error(`fichier absent : ${name}`);
    return file;
  }

  /** Écrit en deux fois : une coupure peut laisser la moitié d'un fichier. */
  #write(action: string, bytes: Uint8Array, store: (part: Uint8Array) => void): void {
    store(bytes.slice(0, bytes.length / 2));
    this.#act(`${action}, seconde moitié`);
    store(bytes);
  }

  #createPorts(): InstallPorts {
    return {
      identity: this.#options.identity ?? CONTENT_IDENTITY,
      folder: {
        prepare: () => this.#act('prepare'),
        list: () => [...this.files.keys()],
        size: (name) => this.files.get(name)?.length ?? null,
        readStart: (name, length) => this.#read(name).slice(0, length),
        digest: async (name) => {
          this.#act('digest');
          return computeMd5(this.#read(name));
        },
        rename: (from, to) => {
          this.#act('rename');
          if (this.files.has(to)) throw new Error(`existe déjà : ${to}`);
          this.files.set(to, this.#read(from));
          this.files.delete(from);
        },
        remove: (name) => {
          this.#act(`remove ${name}`);
          this.files.delete(name);
        },
        freeBytes: () => {
          if (this.actions.length + 1 >= this.cutBefore) throw new PowerCut('téléphone éteint');
          return this.freeBytes - (this.cached?.length ?? 0);
        },
      },
      embedded: {
        md5: computeMd5(this.#options.embedded),
        fetch: async () => {
          this.#act('fetch');
          if (this.#options.isBundled) return;
          this.#write('fetch', this.delivered, (part) => (this.cached = part));
        },
        received: () =>
          this.cached === null ? null : { bytes: this.cached.length, start: this.cached.slice(0, 100) },
        moveTo: async (name) => {
          this.#act('moveTo');
          // Comme expo-file-system, qui refuse une destination déjà prise.
          if (this.files.has(name)) throw new Error(`existe déjà : ${name}`);
          if (this.#options.isBundled) {
            this.#write('moveTo', this.delivered, (part) => this.files.set(name, part));
          } else if (this.cached !== null) {
            this.files.set(name, this.cached);
            this.cached = null;
          }
        },
        discard: () => {
          this.#act('discard');
          this.cached = null;
        },
      },
      open: (name) => this.#open(name),
    };
  }

  #open(name: string): OpenContent {
    this.#act(`open ${name}`);
    this.#read(name);
    this.onOpen(name);
    this.opened.push(name);
    const close = () => void this.opened.splice(this.opened.indexOf(name), 1);
    // Ces tests ne lisent pas la base : seul son nom compte, rendu comme empreinte.
    return { fingerprint: name, close } as OpenContent;
  }
}
