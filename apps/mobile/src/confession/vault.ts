/**
 * Coffre du carnet de confession (ADR 0013, sections 5.4 et 6) : lit et écrit la clé et les notes. Pur : le chiffre, le
 * gardien de la clé et la base arrivent en arguments.
 *
 * Trois règles :
 * - une chose à la fois : une lecture attend la fin de l'écriture en cours ;
 * - aucune erreur n'efface rien, et aucune clé neuve ne se crée tant que la base a une ligne ;
 * - la clé d'abord, relue ; ensuite les notes. Une coupure entre les deux laisse une clé seule, jamais des notes sans clé.
 */
import { parseKeyEntry, serializeKeyEntry, type BackupTrace, type KeyEntry } from './key-entry.ts';
import { parseNotebook, serializeNotebook, type Notebook } from './notebook.ts';
import { IS_LOCK_ON_AT_START } from './owner-choices.ts';
import { areSameBytes, BOX_FORMAT, KEY_BYTES, openBox, sealText, type VaultCipher } from './sealed-box.ts';
import {
  isLasting,
  orFault,
  VaultFault,
  type KeyKeeper,
  type Vault,
  type VaultBase,
  type VaultCode,
  type VaultProtection,
  type VaultReading,
  type VaultRow,
  type WriteAnswer,
} from './vault-port.ts';
import { findVaultState, type BoxReading, type KeyReading, type LockSetting } from './vault-session.ts';

/**
 * Temps laissé au téléphone pour lire. Au-delà, l'app propose de réessayer. Une écriture n'a pas de délai ici : c'est la
 * session qui ferme sans elle (`SEAL_LIMIT_MS`). **Supposé** : à mesurer sur un vrai téléphone au lot C4.
 */
export const READ_LIMIT_MS = 10_000;

export type VaultParts = {
  readonly protection: VaultProtection;
  readonly cipher: VaultCipher;
  readonly keeper: KeyKeeper;
  readonly base: VaultBase;
};

/** Clé gardée en mémoire tant que le carnet est ouvert. */
type HeldKey = {
  readonly key: Uint8Array;
  isLockOn: boolean;
  inBackups: BackupTrace;
  /** Ce que le gardien a rendu, à écrire avec les notes. */
  wrapped: Uint8Array | null;
  /** Faux tant que le gardien ne l'a pas relue : l'écriture suivante la lui redonne d'abord. */
  isKept: boolean;
};

/** Résultat d'une étape, sans erreur levée. */
type Step<T> =
  { readonly value: T; readonly code: null } | { readonly value: null; readonly code: VaultCode };

const settle = <T>(code: VaultCode, step: () => T | Promise<T>): Promise<Step<T>> =>
  orFault(code, step).then(
    (value) => ({ value, code: null }),
    (error: unknown) => ({ value: null, code: error instanceof VaultFault ? error.code : code }),
  );

/** Réponse à temps, ou `giveUp`. Une réponse en retard se perd. */
const withinLimit = <T>(answer: Promise<T>, giveUp: () => T): Promise<T> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve(giveUp()), READ_LIMIT_MS);
    void answer.then((value) => {
      clearTimeout(timer);
      resolve(value);
    });
  });

type Opened = { readonly entry: KeyEntry; readonly notebook: Notebook };

async function openRow(cipher: VaultCipher, row: VaultRow, stored: string): Promise<Opened> {
  const entry = parseKeyEntry(stored);
  const notebook = parseNotebook(await openBox(cipher, entry.key, row.format, row.box));
  if (notebook === null) throw new VaultFault('BOX_CONTENT');
  return { entry, notebook };
}

/** Ce qu'une lecture a trouvé. `held` n'existe que si le carnet se lit. */
type Found = { readonly reading: VaultReading; readonly held: HeldKey | null };

/** La base d'abord : sur Android, elle porte la clé emballée. Puis la clé, le bloc, et le tableau de la section 6. */
async function readVault({ cipher, keeper, base }: VaultParts): Promise<Found> {
  const { value: row, code: rowCode } = await settle('BASE_UNREAD', () => base.read());
  const stored = await settle('KEY_UNREAD', () => keeper.read(row?.wrappedKey ?? null));
  const { value: entryText } = stored;
  const opened =
    row === null || entryText === null ? null : await settle('CIPHER', () => openRow(cipher, row, entryText));

  if (opened?.value) {
    const { entry, notebook } = opened.value;
    return {
      reading: { state: 'readable', notebook, isKeyInOldBackups: entry.inBackups !== 'never' },
      held: { ...entry, wrapped: row?.wrappedKey ?? null, isKept: true },
    };
  }
  // Base illisible : la clé emballée est peut-être dedans, et l'app ne dit donc pas qu'elle manque.
  const isKeyAbsent = entryText === null && rowCode === null;
  const key: KeyReading = stored.code !== null ? 'failed' : isKeyAbsent ? 'absent' : 'read';
  const boxCode = rowCode ?? opened?.code ?? null;
  const present: BoxReading = row === null ? 'absent' : 'present';
  const box: BoxReading = boxCode === null ? present : isLasting(boxCode) ? 'refused' : 'failed';
  const state = findVaultState(key, box);
  // « readable » sans carnet ouvert n'arrive pas ; si cela arrivait, ce serait une panne.
  const reading: VaultReading =
    state === 'empty'
      ? { state }
      : {
          state: state === 'readable' ? 'unavailable' : state,
          code: stored.code ?? boxCode ?? 'KEY_ABSENT',
        };
  return { reading, held: null };
}

const isEmpty = ({ notes, lastConfession }: Notebook): boolean => notes === null && lastConfession === null;

/** Un seul par app : deux coffres ne s'attendraient pas l'un l'autre. */
export function createVault(parts: VaultParts): Vault {
  const { protection, cipher, keeper, base } = parts;
  /** `null` : fermé. `key` à `null` : ouvert, et rien n'est encore gardé. */
  let session: { key: HeldKey | null } | null = null;
  /** Rang de la dernière ouverture : une lecture en retard ne garde pas la clé en mémoire. */
  let opening = 0;
  let queue: Promise<unknown> = Promise.resolve();

  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const answer = queue.then(task);
    queue = answer.catch(() => undefined);
    return answer;
  };

  const forget = () => {
    session?.key?.key.fill(0);
    session = null;
  };

  /** Donne la clé au gardien, qui la relit. */
  async function keep(held: HeldKey): Promise<void> {
    held.isKept = false;
    const isOut = await keeper.staysOutOfBackups();
    if (!isOut) held.inBackups = 'now';
    else if (held.inBackups === 'now') held.inBackups = 'before';
    held.wrapped = await keeper.keep(serializeKeyEntry(held), isOut);
    held.isKept = true;
  }

  const write = (row: VaultRow) => orFault('BASE_UNWRITTEN', () => base.write(row));

  /** Première note. Une ligne trouvée ici a déjà une clé : en créer une autre perdrait ses notes. */
  async function createKey(): Promise<HeldKey> {
    if ((await orFault('BASE_UNREAD', () => base.read())) !== null) throw new VaultFault('BASE_NOT_EMPTY');
    const key = await orFault('CIPHER', () => cipher.createKey());
    if (key.length !== KEY_BYTES) throw new VaultFault('CIPHER');
    return { key, isLockOn: IS_LOCK_ON_AT_START, inBackups: 'never', wrapped: null, isKept: false };
  }

  async function sealNotebook(notebook: Notebook): Promise<void> {
    if (session === null) throw new VaultFault('NOT_OPEN');
    // Des mots ajoutés puis ôtés avant la première écriture : rien n'a à exister.
    if (session.key === null && isEmpty(notebook)) return;
    const held = (session.key ??= await createKey());
    const box = await sealText(cipher, held.key, serializeNotebook(notebook));
    if (!held.isKept) await orFault('KEY_UNKEPT', () => keep(held));
    await write({ format: BOX_FORMAT, wrappedKey: held.wrapped, box });
  }

  /**
   * Récrit l'entrée d'une clé qui a déjà des notes. En cas d'échec, ce que le téléphone garde fait foi, si c'est encore cette
   * clé : sinon, ne pas avoir pu changer un réglage empêcherait de garder les notes.
   */
  async function rewriteKey(held: HeldKey, isLockOn: boolean): Promise<void> {
    const { inBackups, wrapped } = held;
    const before = { isLockOn: held.isLockOn, inBackups, wrapped };
    try {
      held.isLockOn = isLockOn;
      await orFault('KEY_UNKEPT', () => keep(held));
      const row = held.wrapped === null ? null : base.read();
      if (row !== null) await write({ ...row, wrappedKey: held.wrapped });
    } catch (error) {
      Object.assign(held, before, { isKept: false });
      const { value: kept } = await settle('KEY_UNREAD', async () => {
        const stored = await keeper.read(wrapped);
        return stored === null ? null : parseKeyEntry(stored);
      });
      if (kept !== null && areSameBytes(kept.key, held.key)) {
        Object.assign(held, { isLockOn: kept.isLockOn, inBackups: kept.inBackups, isKept: true });
      }
      throw error;
    }
  }

  async function changeLock(isOn: boolean): Promise<void> {
    const held = session?.key ?? null;
    if (held === null || (await orFault('BASE_UNREAD', () => base.read())) === null) {
      throw new VaultFault('NOT_OPEN');
    }
    await rewriteKey(held, isOn);
  }

  const answerWrite = (task: () => Promise<void>): Promise<WriteAnswer> =>
    inTurn(async () => {
      const { code } = await settle('BASE_UNWRITTEN', task);
      return code === null ? { isKept: true } : { isKept: false, code };
    });

  /**
   * Code posé après la première note (iPhone) : la même clé se récrit hors des sauvegardes. Après la lecture, et sans la
   * faire attendre. Un échec ne se dit pas : les notes sont lues, et la prochaine ouverture recommence.
   */
  async function moveOutOfBackups(held: HeldKey): Promise<void> {
    if (session?.key !== held || held.inBackups !== 'now') return;
    const { value: canLeave } = await settle('KEY_UNREAD', () => keeper.staysOutOfBackups());
    if (canLeave === true) await settle('KEY_UNKEPT', () => rewriteKey(held, held.isLockOn));
  }

  const readLock = async (): Promise<LockSetting> => {
    const { value } = await settle('KEY_UNREAD', async (): Promise<LockSetting> => {
      const row = base.read();
      // Une clé restée seule, après une réinstallation (iPhone), porte le réglage d'un ancien carnet.
      if (row === null) return 'unset';
      const stored = await keeper.read(row.wrappedKey);
      return stored === null ? 'unreadable' : parseKeyEntry(stored).isLockOn ? 'on' : 'off';
    });
    return value ?? 'unreadable';
  };

  return {
    protection,
    readLock: () => withinLimit(inTurn(readLock), () => 'unreadable'),
    open() {
      opening += 1;
      const rank = opening;
      const reading = inTurn(async (): Promise<VaultReading> => {
        forget();
        const { reading: found, held } = await readVault(parts);
        if (rank !== opening) {
          held?.key.fill(0);
        } else if (held !== null) {
          session = { key: held };
          void inTurn(() => moveOutOfBackups(held));
        } else if (found.state === 'empty') {
          session = { key: null };
        }
        return found;
      });
      return withinLimit(reading, () => {
        if (rank === opening) opening += 1;
        return { state: 'unavailable', code: 'SLOW' };
      });
    },
    seal: (notebook) => answerWrite(() => sealNotebook(notebook)),
    setLock: (isOn) => answerWrite(() => changeLock(isOn)),
    close() {
      opening += 1;
      // Pas tout de suite : une écriture en cours scellerait avec une clé déjà mise à zéro.
      return inTurn(async () => forget());
    },
  };
}

/** Coffre d'un build qui n'a pas de quoi garder la clé : il ne lit rien et n'écrit rien. */
export function createMissingVault(): Vault {
  const refuse = (): Promise<WriteAnswer> => Promise.resolve({ isKept: false, code: 'NO_KEEPER' });
  return {
    protection: 'missing',
    readLock: () => Promise.resolve('unreadable'),
    open: () => Promise.resolve({ state: 'unavailable', code: 'NO_KEEPER' }),
    seal: refuse,
    setLock: refuse,
    close: () => Promise.resolve(),
  };
}
