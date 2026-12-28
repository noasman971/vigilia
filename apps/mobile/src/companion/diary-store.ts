/**
 * Garde `Diary` : l'examen, le cahier et la date de confession dans le coffre chiffré, le reste dans les préférences. Pur :
 * les deux arrivent en arguments.
 *
 * Les écrans lisent et changent `Diary` comme avant, sans attendre. Le coffre, lui, répond plus tard :
 * - un changement attend, visible à l'écran, tant que le coffre ne l'a pas gardé ; il s'ajoute alors à ce qu'il garde ;
 * - une panne n'efface rien et ne perd rien : `getTrouble` la dit, et `open` réessaie ;
 * - l'ancienne copie des préférences ne s'efface qu'une fois relue, identique, dans le coffre.
 */
import type { EraseAnswer, Vault, VaultReading } from '../confession/vault-port.ts';
import type { PreferencesStore } from '../preferences/store.ts';
import { readStoredJson, writeStoredJson } from '../preferences/stored-json.ts';
import { DIARY_KEY, parseDiary, type Diary } from './diary.ts';
import {
  DIARY_CONTENT,
  EMPTY_SECRETS,
  findSecrets,
  haveSameSecrets,
  mergeSecrets,
  omitSecrets,
  readSecrets,
  type DiarySecrets,
} from './diary-secrets.ts';

/** Effacement commencé : tant qu'elle est là, le coffre ne s'ouvre pas sans l'avoir fini (ADR 0013, section 9). */
export const ERASURE_KEY = 'vault-erasure.v1';

/**
 * Temps laissé au coffre pour finir ce qu'il fait avant un effacement. Un téléphone muet pendant qu'il garde la clé ne
 * répondrait jamais (`vault-port.ts`) : l'effacement passe alors outre, et se finit à l'ouverture suivante de l'app.
 */
export const SETTLE_LIMIT_MS = 10_000;

/**
 * « notKept » : le dernier changement n'est qu'à l'écran, à réessayer. « notOpened » : panne, à réessayer. « newer » : une
 * version plus récente de l'app l'a écrit. « unreadable » : la clé est perdue, ou le coffre abîmé, pour de bon.
 * « notErased » : un effacement n'a pas fini, à réessayer.
 */
export type DiaryTrouble = 'notKept' | 'notOpened' | 'newer' | 'unreadable' | 'notErased';

/** Vrai si l'examen et le cahier déjà gardés ne se voient pas : une liste vide ne veut alors rien dire. */
export const isDiaryClosed = (trouble: DiaryTrouble | null): boolean =>
  trouble !== null && trouble !== 'notKept';

/** « restLeft » : le coffre est effacé, pas les préférences. */
export type DiaryErasure = EraseAnswer | 'restLeft';

type Edit = (diary: Diary) => Diary;
/** Un objet par changement : le même `edit` peut servir deux fois. */
type WaitingEdit = { readonly edit: Edit };
type Phase = 'closed' | 'opening' | 'open' | 'stuck' | 'erasing';

export type DiaryStore = {
  getDiary(): Diary;
  /** Ce qui n'est pas gardé, ou ne s'ouvre pas ; `null` si tout va. */
  getTrouble(): DiaryTrouble | null;
  subscribe(listener: () => void): () => void;
  /**
   * @param edit Peut se rejouer plus tard sur ce que le coffre gardait : dire l'état voulu (« coché »), jamais une bascule,
   * et tirer un identifiant avant.
   * @returns Faux si le changement est refusé (un effacement est en cours), ou si un réglage n'a pas pu s'écrire dans les
   * préférences. Pour l'examen et le cahier, la suite est dans `getTrouble`.
   */
  change(edit: Edit): boolean;
  /** Au lancement, à chaque retour de l'app, et sur « Réessayer » : ouvre le coffre, ou finit ce qui a échoué. */
  open(): Promise<void>;
  /** Relit tout, coffre compris, après une restauration. */
  reload(): void;
  /**
   * Efface le coffre, puis le reste.
   * @param clearRest Vide les préférences. Sans lui, elles restent, et ce qui attendait à l'écran aussi.
   */
  erase(clearRest?: () => void): Promise<DiaryErasure>;
  /** Attend la fin de ce qui est commencé. */
  settle(): Promise<void>;
};

const haveSameRest = (one: Diary, other: Diary): boolean =>
  Object.entries(omitSecrets(one)).every(([key, value]) => value === other[key as keyof Diary]);

type FailedReading = Extract<VaultReading<DiarySecrets>, { readonly code: unknown }>;

function nameTrouble({ state, code }: FailedReading): DiaryTrouble {
  if (code === 'NEWER_FORMAT') return 'newer';
  return state === 'unavailable' ? 'notOpened' : 'unreadable';
}

/** Attend un travail, jamais au-delà de `limit`. */
const waitInTime = (work: Promise<void>, limit: number): Promise<void> =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, limit);
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    work.then(finish, finish);
  });

/** @param onTrouble Un changement de la personne n'est pas gardé. */
export function createDiaryStore(
  preferences: PreferencesStore,
  vault: Vault<DiarySecrets>,
  onTrouble: (trouble: DiaryTrouble) => void,
): DiaryStore {
  const hasVault = vault.protection !== 'missing';
  const readStored = () => parseDiary(readStoredJson(preferences, DIARY_KEY));
  const listeners = new Set<() => void>();
  let diary = readStored();
  /** Ancienne copie, encore dans les préférences. */
  let former = hasVault ? findSecrets(diary) : null;
  /**
   * Ce que le coffre a dit garder, ancienne copie comprise, tant qu'elle n'est pas ôtée. Un nouvel essai repart de là : de
   * l'ancienne copie, une faute retirée depuis reviendrait.
   */
  let taken: DiarySecrets | null = null;
  let phase: Phase = 'closed';
  let trouble: DiaryTrouble | null = null;
  /** Changements que le coffre ne garde pas encore, dans l'ordre. L'écran les montre déjà. */
  let waiting: readonly WaitingEdit[] = [];
  /** Vrai si la personne attend que son changement soit gardé. */
  let isAwaited = false;
  let opening: Promise<void> | null = null;
  let flushing: Promise<void> | null = null;

  const isOpen = () => phase === 'open';
  /** Faux si un effacement a pris la place : ce qui vient d'être lu ne vaut plus. */
  const isOpening = () => phase === 'opening';
  const publish = (next: Diary) => {
    diary = next;
    for (const listener of listeners) listener();
  };
  const setTrouble = (what: DiaryTrouble | null, next = diary) => {
    trouble = what;
    publish(next);
    if (what !== null && isAwaited) onTrouble(what);
    isAwaited = false;
  };

  /** Ce qui n'est peut-être pas au coffre : l'ancienne copie, avec ce qui a changé depuis ; `null` s'il n'y en a plus. */
  const findCopy = (): DiarySecrets | null => (former === null ? null : (taken ?? former));

  /** Rejoue sur `base` ce qui attend. */
  const replay = (base: DiarySecrets): DiarySecrets =>
    waiting.reduce((secrets, { edit }) => readSecrets(edit({ ...diary, ...secrets })), base);

  /** Sans coffre, tout y va. Avec lui, l'ancienne copie y reste tant qu'elle n'est pas passée. */
  const writeRest = (next: Diary): boolean =>
    writeStoredJson(preferences, DIARY_KEY, hasVault ? { ...omitSecrets(next), ...former } : next);

  /** Le coffre ne s'ouvre pas : l'écran montre `secrets`, et ce qui attend. */
  function stick(what: DiaryTrouble, secrets: DiarySecrets): void {
    phase = 'stuck';
    setTrouble(what, { ...diary, ...replay(secrets) });
  }

  /**
   * Relit le coffre, et n'ôte l'ancienne copie que s'il rend ce qu'il vient de garder.
   * @returns Vrai s'il n'en reste pas. Sinon elle reviendrait au lancement suivant, avec des fautes déjà effacées.
   */
  async function dropFormer(kept: DiarySecrets): Promise<boolean> {
    if (former === null) return true;
    const reading = await vault.open();
    if (reading.state !== 'readable' && reading.state !== 'empty') {
      stick('notOpened', kept);
      return false;
    }
    // Tout retiré avant la première écriture : le coffre reste vide, et c'est ce qu'il devait garder.
    const found = reading.state === 'readable' ? reading.notebook : EMPTY_SECRETS;
    if (DIARY_CONTENT.serialize(found) !== DIARY_CONTENT.serialize(kept)) return false;
    const copy = former;
    former = null;
    if (writeRest(diary) && findSecrets(readStored()) === null) {
      taken = null;
      return true;
    }
    former = copy;
    return false;
  }

  /** Scelle ce qui attend, puis ôte l'ancienne copie. S'arrête au premier refus, sauf si un changement est arrivé depuis. */
  async function sealChanges(): Promise<void> {
    while (isOpen() && (waiting.length > 0 || former !== null)) {
      const edits = waiting;
      const secrets = readSecrets(diary);
      const { isKept } = await vault.seal(secrets);
      if (isKept) waiting = waiting.filter((edit) => !edits.includes(edit));
      if (isKept && former !== null) taken = secrets;
      const isDone = isOpen() && isKept && (await dropFormer(secrets));
      if (!isOpen()) return;
      if (!isDone && (isKept ? waiting.length === 0 : waiting === edits)) return setTrouble('notKept');
    }
    if (isOpen()) setTrouble(null);
  }
  const flush = (): Promise<void> =>
    (flushing ??= sealChanges().finally(() => {
      flushing = null;
    }));

  /** @returns Vrai s'il n'y a pas, ou plus, d'effacement à finir. */
  async function finishErasure(): Promise<boolean> {
    if (preferences.get(ERASURE_KEY) === null) return true;
    if ((await vault.erase()) !== 'erased') return false;
    preferences.remove(ERASURE_KEY);
    return true;
  }

  async function openVault(): Promise<void> {
    if (isOpen()) return flush();
    phase = 'opening';
    const isErasureOver = await finishErasure();
    if (!isOpening()) return;
    if (!isErasureOver) return stick('notErased', findCopy() ?? EMPTY_SECRETS);
    const reading = await vault.open();
    if (!isOpening()) return;
    if (reading.state !== 'readable' && reading.state !== 'empty') {
      return stick(nameTrouble(reading), findCopy() ?? EMPTY_SECRETS);
    }
    const kept = reading.state === 'readable' ? reading.notebook : EMPTY_SECRETS;
    const copy = findCopy();
    phase = 'open';
    trouble = null;
    publish({ ...diary, ...replay(copy === null ? kept : mergeSecrets(kept, copy)) });
    return flush();
  }

  /** Sans coffre : tout est dans les préférences. */
  function noteRest(isKept: boolean): void {
    if (!isKept || trouble !== null) setTrouble(isKept ? null : 'notKept');
    isAwaited = false;
  }

  function open(): Promise<void> {
    if (phase === 'erasing') return Promise.resolve();
    if (!hasVault) {
      if (trouble !== null) noteRest(writeRest(diary));
      return Promise.resolve();
    }
    return (opening ??= openVault()
      .catch(() => {
        if (isOpening() || isOpen()) stick('notOpened', findCopy() ?? EMPTY_SECRETS);
      })
      .finally(() => {
        opening = null;
        // Un effacement a pris la place de cette ouverture : ce qui s'est écrit depuis attend encore.
        if (phase === 'closed' && waiting.length > 0) void open();
      }));
  }

  async function settle(): Promise<void> {
    while (opening !== null || flushing !== null) await (opening ?? flushing);
  }

  async function erase(clearRest?: () => void): Promise<DiaryErasure> {
    await waitInTime(settle(), SETTLE_LIMIT_MS);
    const before = phase;
    phase = 'erasing';
    let answer: EraseAnswer;
    try {
      preferences.set(ERASURE_KEY, '1');
      answer = await vault.erase();
      if (answer === 'unchanged') preferences.remove(ERASURE_KEY);
    } catch {
      answer = 'unchanged';
    }
    if (answer === 'unchanged') {
      phase = before;
      return answer;
    }
    phase = 'closed';
    let isRestLeft = false;
    try {
      clearRest?.();
      if (answer === 'erased') preferences.remove(ERASURE_KEY);
      else preferences.set(ERASURE_KEY, '1');
    } catch {
      isRestLeft = true;
    }
    // Sans coffre, rien d'autre n'a été effacé.
    if (isRestLeft && !hasVault) return 'unchanged';
    if (clearRest !== undefined) waiting = [];
    isAwaited = false;
    const stored = readStored();
    former = hasVault ? findSecrets(stored) : null;
    taken = null;
    setTrouble(null, { ...stored, ...(isRestLeft ? EMPTY_SECRETS : replay(readSecrets(stored))) });
    if (isRestLeft) return 'restLeft';
    if (answer === 'erased') await waitInTime(open(), SETTLE_LIMIT_MS);
    else stick('notErased', findCopy() ?? EMPTY_SECRETS);
    return answer;
  }

  return {
    getDiary: () => diary,
    getTrouble: () => trouble,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    change(edit) {
      const next = edit(diary);
      if (next === diary) return true;
      if (phase === 'erasing') return false;
      const isSecretSame = haveSameSecrets(next, diary);
      const isRestKept = hasVault && haveSameRest(next, diary) ? true : writeRest(next);
      if (hasVault && !isSecretSame) waiting = [...waiting, { edit }];
      if (!isSecretSame) isAwaited = true;
      publish(next);
      if (!hasVault && !(isSecretSame && trouble === null)) noteRest(isRestKept);
      if (hasVault && !isSecretSame) void open();
      return isRestKept || (!hasVault && !isSecretSame);
    },
    open,
    reload() {
      const stored = readStored();
      if (hasVault) former = findSecrets(stored);
      else trouble = null;
      if (former === null) taken = null;
      publish(hasVault ? { ...stored, ...readSecrets(diary) } : stored);
      // Ce qui attend se rejouera sur ce que rend le coffre.
      if (isOpen()) phase = 'closed';
      void open();
    },
    erase,
    settle,
  };
}
