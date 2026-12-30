/**
 * Coffre du carnet de confession (ADR 0013, sections 5.4 et 6) : lit et écrit la clé et les notes. Pur : le chiffre, le
 * gardien de la clé et la base arrivent en arguments.
 *
 * Quatre règles :
 * - une chose à la fois : une lecture attend la fin de l'écriture en cours ;
 * - aucune erreur n'efface rien, et aucune clé neuve ne se crée tant que la base a une ligne ;
 * - la clé d'abord, relue ; ensuite les notes. Une coupure entre les deux laisse une clé seule, jamais des notes sans clé ;
 * - tout ce qui n'écrit rien a un délai. Seul le téléphone qui garde la clé n'en a pas : en retard, il l'écrirait encore,
 *   par-dessus la suivante.
 */
import {
  parseKeyEntry,
  peekKeyEntry,
  serializeKeyEntry,
  type BackupTrace,
  type KeyEntry,
} from './key-entry.ts';
import type { Notebook } from './notebook.ts';
import { IS_LOCK_ON_AT_START } from './owner-choices.ts';
import {
  areSameBytes,
  BOX_FORMAT,
  checkBoxFormat,
  KEY_BYTES,
  openBox,
  sealText,
  type VaultCipher,
} from './sealed-box.ts';
import {
  isLasting,
  orFault,
  VaultFault,
  type EraseAnswer,
  type KeyKeeper,
  type Vault,
  type VaultBase,
  type VaultCode,
  type VaultContent,
  type VaultProtection,
  type VaultReading,
  type VaultRow,
  type WriteAnswer,
} from './vault-port.ts';
import { findVaultState, type BoxReading, type KeyReading, type LockSetting } from './vault-session.ts';

/**
 * Temps laissé au téléphone pour lire, attente comprise, ou pour sceller. Au-delà, l'app propose de réessayer, ou garde
 * l'ancien carnet. **Supposé** : à mesurer sur un vrai téléphone au lot C4.
 */
export const READ_LIMIT_MS = 10_000;

/** Temps laissé à une question dont on peut se passer. Court : des notes attendent derrière elle. **Supposé**, aussi. */
export const CHECK_LIMIT_MS = 2_000;

export type VaultParts<Content = Notebook> = {
  readonly protection: VaultProtection;
  readonly content: VaultContent<Content>;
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

/**
 * Réponse à temps, ou `SLOW`. Pour ce qui n'écrit rien : la réponse en retard se perd.
 * @param forgetLate Reçoit la réponse en retard, pour effacer ce qu'elle porte.
 */
const inTime = <T>(
  limit: number,
  ask: () => Promise<T>,
  forgetLate: (late: T) => void = () => {},
): Promise<T> =>
  new Promise((resolve, reject) => {
    let isLate = false;
    const timer = setTimeout(() => {
      isLate = true;
      reject(new VaultFault('SLOW'));
    }, limit);
    ask()
      .then((value) => (isLate ? forgetLate(value) : resolve(value)), reject)
      .finally(() => clearTimeout(timer));
  });

type Opened<Content> = { readonly entry: KeyEntry; readonly notebook: Content };

async function openRow<Content>(
  { cipher, content }: VaultParts<Content>,
  row: VaultRow,
  stored: string,
): Promise<Opened<Content>> {
  const entry = parseKeyEntry(stored);
  try {
    const notebook = content.parse(await openBox(cipher, entry.key, row.format, row.box));
    if (notebook === null) throw new VaultFault('BOX_CONTENT');
    return { entry, notebook };
  } catch (error) {
    entry.key.fill(0);
    throw error;
  }
}

/** La ligne, si cette version de l'app sait la lire. Jugée avant la clé : un format suivant peut la ranger ailleurs. */
function readKnownRow(base: VaultBase): VaultRow | null {
  const row = base.read();
  if (row !== null) checkBoxFormat(row.format);
  return row;
}

/** Ce qu'une lecture a trouvé. `held` n'existe que si le carnet se lit. */
type Found<Content> = { readonly reading: VaultReading<Content>; readonly held: HeldKey | null };

/** La base d'abord : sur Android, elle porte la clé emballée. Puis la clé, le bloc, et le tableau de la section 6. */
async function readVault<Content>(parts: VaultParts<Content>): Promise<Found<Content>> {
  const { keeper, base } = parts;
  const { value: row, code: rowCode } = await settle('BASE_UNREAD', () => readKnownRow(base));
  const stored = await settle('KEY_UNREAD', () => keeper.read(row?.wrappedKey ?? null));
  const { value: entryText } = stored;
  const opened =
    row === null || entryText === null ? null : await settle('CIPHER', () => openRow(parts, row, entryText));

  if (opened?.value) {
    const { entry, notebook } = opened.value;
    return {
      reading: { state: 'readable', notebook, isKeyInOldBackups: entry.inBackups !== 'never' },
      held: { ...entry, wrapped: row?.wrappedKey ?? null, isKept: true },
    };
  }
  // Clé emballée abîmée (Android) : elle est là, et ne s'ouvrira jamais. Le bloc non plus.
  const refusedCode = stored.code !== null && isLasting(stored.code) ? stored.code : null;
  // Base illisible : la clé emballée est peut-être dedans, et l'app ne dit donc pas qu'elle manque.
  const isKeyAbsent = stored.code === null && entryText === null && rowCode === null;
  const hasKeyFailed = stored.code !== null && refusedCode === null;
  const key: KeyReading = hasKeyFailed ? 'failed' : isKeyAbsent ? 'absent' : 'read';
  const boxCode = rowCode ?? refusedCode ?? opened?.code ?? null;
  const present: BoxReading = row === null ? 'absent' : 'present';
  const box: BoxReading = boxCode === null ? present : isLasting(boxCode) ? 'refused' : 'failed';
  const state = findVaultState(key, box);
  // « readable » sans carnet ouvert n'arrive pas ; si cela arrivait, ce serait une panne.
  const reading: VaultReading<Content> =
    state === 'empty'
      ? { state }
      : {
          state: state === 'readable' ? 'unavailable' : state,
          code: stored.code ?? boxCode ?? 'KEY_ABSENT',
        };
  return { reading, held: null };
}

/** Tour d'une lecture. En retard, l'app a déjà dit que le carnet ne s'ouvre pas : rien ne doit plus s'ouvrir. */
type Turn = { isLate: boolean };

/** Un seul par app : deux coffres ne s'attendraient pas l'un l'autre. */
export function createVault<Content = Notebook>(parts: VaultParts<Content>): Vault<Content> {
  const { protection, content, cipher, keeper, base } = parts;
  /** `null` : fermé. `key` à `null` : ouvert, et rien n'est encore gardé. */
  let session: { key: HeldKey | null } | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const answer = queue.then(task);
    queue = answer.catch(() => undefined);
    return answer;
  };

  /**
   * Lecture à son tour. Le délai court depuis la demande, attente comprise. Sans réponse à temps, elle laisse la place à la
   * suite, car elle n'écrit rien : « Réessayer » interroge donc le téléphone de nouveau.
   */
  const readInTurn = <T>(giveUp: T, read: (turn: Turn) => Promise<T>): Promise<T> => {
    const turn: Turn = { isLate: false };
    let start = () => {};
    const answer = new Promise<T>((resolve) => {
      const timer = setTimeout(() => {
        turn.isLate = true;
        resolve(giveUp);
      }, READ_LIMIT_MS);
      start = () =>
        void read(turn).then((value) => {
          clearTimeout(timer);
          resolve(value);
        });
    });
    void inTurn(async () => {
      if (!turn.isLate) start();
      return answer;
    });
    return answer;
  };

  const forget = () => {
    session?.key?.key.fill(0);
    session = null;
  };

  const askIfOut = (limit: number) => inTime(limit, () => keeper.staysOutOfBackups());

  /** Donne la clé au gardien, qui la relit. */
  async function keep(held: HeldKey, isOut: boolean): Promise<void> {
    held.isKept = false;
    if (!isOut) held.inBackups = 'now';
    else if (held.inBackups === 'now') held.inBackups = 'before';
    held.wrapped = await keeper.keep(serializeKeyEntry(held), isOut);
    held.isKept = true;
  }

  /** Ce que le gardien garde de cette clé, ou `null` : rien, ou une autre clé. */
  async function findKept({ key, wrapped }: HeldKey, limit: number): Promise<Omit<KeyEntry, 'key'> | null> {
    const stored = await inTime(limit, () => keeper.read(wrapped));
    if (stored === null) return null;
    return peekKeyEntry(stored, (entry) =>
      areSameBytes(entry.key, key) ? { isLockOn: entry.isLockOn, inBackups: entry.inBackups } : null,
    );
  }

  /**
   * Vrai si le téléphone n'a plus cette clé, carnet ouvert. Une panne ne dit rien, et n'empêche pas d'écrire.
   *
   * iPhone : ôter le code du téléphone la détruit (point 14). L'app l'a encore, et la lui rend ; à la fermeture, il serait
   * trop tard. Android : la clé du Keystore ne se rend pas. Tant que la base a une ligne, le gardien refuse d'en créer une
   * autre (`KEY_ABSENT`) : la note n'est alors pas dite gardée, et rien ne s'écrit par-dessus les anciennes.
   */
  async function isKeyGone(held: HeldKey): Promise<boolean> {
    const { value: kept, code } = await settle('KEY_UNREAD', () => findKept(held, CHECK_LIMIT_MS));
    return kept === null && (code === null || isLasting(code));
  }

  const write = (row: VaultRow) => orFault('BASE_UNWRITTEN', () => base.write(row));

  /** Première note. Une ligne trouvée ici a déjà une clé : en créer une autre perdrait ses notes. */
  async function createKey(): Promise<HeldKey> {
    if (await orFault('BASE_UNREAD', () => base.hasRow())) throw new VaultFault('BASE_NOT_EMPTY');
    const key = await orFault('CIPHER', () =>
      inTime(
        READ_LIMIT_MS,
        () => cipher.createKey(),
        (late) => void late.fill(0),
      ),
    );
    if (key.length !== KEY_BYTES) throw new VaultFault('CIPHER');
    return { key, isLockOn: IS_LOCK_ON_AT_START, inBackups: 'never', wrapped: null, isKept: false };
  }

  async function sealNotebook(notebook: Content): Promise<void> {
    if (session === null) throw new VaultFault('NOT_OPEN');
    // Des mots ajoutés puis ôtés avant la première écriture : rien n'a à exister.
    if (session.key === null && content.isEmpty(notebook)) return;
    const held = (session.key ??= await createKey());
    const box = await inTime(READ_LIMIT_MS, () =>
      sealText(cipher, held.key, content.serialize(notebook), content.maxBytes),
    );
    if (held.isKept && (await isKeyGone(held))) held.isKept = false;
    if (!held.isKept) await orFault('KEY_UNKEPT', async () => keep(held, await askIfOut(READ_LIMIT_MS)));
    await write({ format: BOX_FORMAT, wrappedKey: held.wrapped, box });
  }

  /**
   * Récrit l'entrée d'une clé qui a déjà des notes. En cas d'échec, ce que le téléphone garde fait foi, si c'est encore cette
   * clé. Sinon, ne pas avoir pu changer un réglage empêcherait de garder les notes ; ou l'app dirait allumé un verrou éteint.
   */
  async function rewriteKey(held: HeldKey, isLockOn: boolean, isOut: boolean): Promise<void> {
    const { inBackups, wrapped } = held;
    const before = { isLockOn: held.isLockOn, inBackups, wrapped };
    try {
      held.isLockOn = isLockOn;
      await orFault('KEY_UNKEPT', () => keep(held, isOut));
      const row = held.wrapped === null ? null : base.read();
      if (row !== null) await write({ ...row, wrappedKey: held.wrapped });
    } catch (error) {
      Object.assign(held, before, { isKept: false });
      const { value: kept } = await settle('KEY_UNREAD', () => findKept(held, READ_LIMIT_MS));
      if (kept !== null) Object.assign(held, kept, { isKept: true });
      if (kept?.isLockOn !== isLockOn) throw error;
    }
  }

  async function changeLock(isOn: boolean): Promise<void> {
    const held = session?.key ?? null;
    if (held === null || (await orFault('BASE_UNREAD', () => base.read())) === null) {
      throw new VaultFault('NOT_OPEN');
    }
    await rewriteKey(held, isOn, await orFault('KEY_UNKEPT', () => askIfOut(READ_LIMIT_MS)));
  }

  const answerWrite = (task: () => Promise<void>): Promise<WriteAnswer> =>
    inTurn(async () => {
      const { code } = await settle('BASE_UNWRITTEN', task);
      return code === null ? { isKept: true } : { isKept: false, code };
    });

  /**
   * Code posé après la première note (iPhone) : la même clé se récrit hors des sauvegardes. Après la lecture, et sans la
   * faire attendre. Un échec, ou un téléphone qui tarde, ne se dit pas : les notes sont lues, et la prochaine ouverture
   * recommence.
   */
  async function moveOutOfBackups(held: HeldKey): Promise<void> {
    if (session?.key !== held || held.inBackups !== 'now') return;
    const { value: canLeave } = await settle('KEY_UNREAD', () => askIfOut(CHECK_LIMIT_MS));
    if (canLeave === true) await settle('KEY_UNKEPT', () => rewriteKey(held, held.isLockOn, true));
  }

  const readLock = async (): Promise<LockSetting> => {
    const { value } = await settle('KEY_UNREAD', async (): Promise<LockSetting> => {
      const row = base.read();
      // Une clé restée seule, après une réinstallation (iPhone), porte le réglage d'un ancien carnet.
      if (row === null) return 'unset';
      const stored = await keeper.read(row.wrappedKey);
      return stored === null
        ? 'unreadable'
        : peekKeyEntry(stored, ({ isLockOn }) => (isLockOn ? 'on' : 'off'));
    });
    return value ?? 'unreadable';
  };

  /** La clé d'abord : dès qu'elle n'est plus là, les notes sont illisibles, vieilles copies comprises. */
  async function eraseAll(): Promise<EraseAnswer> {
    const { code } = await settle('KEY_UNKEPT', () => keeper.forget());
    if (code !== null) {
      // Android : la clé emballée est dans la base. Sans elle, le gardien dirait « absente » une clé qui se lit encore.
      const { value: row } = await settle('BASE_UNREAD', () => base.read());
      const { value: entry } = await settle('KEY_UNREAD', () => keeper.read(row?.wrappedKey ?? null));
      return entry === null ? 'unfinished' : 'unchanged';
    }
    forget();
    const removal = await settle('BASE_UNWRITTEN', () => base.remove());
    return removal.code === null ? 'erased' : 'unfinished';
  }

  return {
    protection,
    readLock: () => readInTurn<LockSetting>('unreadable', readLock),
    open() {
      // À part : une lecture abandonnée dans la file oublie quand même la clé d'avant.
      void inTurn(async () => forget());
      return readInTurn<VaultReading<Content>>({ state: 'unavailable', code: 'SLOW' }, async (turn) => {
        const { reading, held } = await readVault(parts);
        if (turn.isLate) {
          held?.key.fill(0);
        } else if (held !== null) {
          session = { key: held };
          void inTurn(() => moveOutOfBackups(held));
        } else if (reading.state === 'empty') {
          session = { key: null };
        }
        return reading;
      });
    },
    seal: (notebook) => answerWrite(() => sealNotebook(notebook)),
    setLock: (isOn) => answerWrite(() => changeLock(isOn)),
    close() {
      // Pas tout de suite : une écriture en cours scellerait avec une clé déjà mise à zéro.
      return inTurn(async () => forget());
    },
    erase: () => readInTurn<EraseAnswer>('unfinished', eraseAll),
  };
}

/** Coffre d'un build qui n'a pas de quoi garder la clé : il ne lit rien et n'écrit rien. */
export function createMissingVault<Content = Notebook>(): Vault<Content> {
  const refuse = (): Promise<WriteAnswer> => Promise.resolve({ isKept: false, code: 'NO_KEEPER' });
  return {
    protection: 'missing',
    readLock: () => Promise.resolve('unreadable'),
    open: () => Promise.resolve({ state: 'unavailable', code: 'NO_KEEPER' }),
    seal: refuse,
    setLock: refuse,
    close: () => Promise.resolve(),
    erase: () => Promise.resolve('erased'),
  };
}

/**
 * Coffre écrit par un autre build, que celui-ci n'a pas de quoi ouvrir. Fermé, et non « missing » : les notes suivantes iraient
 * alors en clair dans les préférences, et l'app dirait effacé un coffre toujours là.
 */
export function createClosedVault<Content = Notebook>(base: VaultBase): Vault<Content> {
  return {
    ...createMissingVault<Content>(),
    protection: 'phoneKey',
    async erase() {
      await settle('BASE_UNWRITTEN', () => base.remove());
      // La clé reste : seul un build qui a de quoi la garder saura la détruire. La marque de l'effacement l'attend.
      return 'unfinished';
    },
  };
}
