/**
 * Garde `Diary` : l'examen, le cahier et la date de confession dans le coffre chiffré, le reste dans les préférences. Pur :
 * les deux arrivent en arguments.
 *
 * Les écrans lisent et changent `Diary` comme avant, sans attendre. Le coffre, lui, répond plus tard :
 * - un changement fait avant qu'il s'ouvre s'ajoute ensuite à ce qu'il garde ;
 * - une panne n'efface rien : le changement est refusé, et l'app le dit ;
 * - l'ancienne copie des préférences ne s'efface qu'une fois relue, identique, dans le coffre.
 */
import type { EraseAnswer, Vault } from '../confession/vault-port.ts';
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

/** « notOpened » : panne, à réessayer. « unreadable » : la clé est perdue, ou le coffre abîmé, pour de bon. */
export type DiaryTrouble = 'notKept' | 'notOpened' | 'unreadable';

/** « restLeft » : le coffre est effacé, pas les préférences. */
export type DiaryErasure = EraseAnswer | 'restLeft';

type Edit = (diary: Diary) => Diary;
type Phase = 'closed' | 'opening' | 'open' | 'stuck' | 'erasing';

export type DiaryStore = {
  getDiary(): Diary;
  /** Pourquoi le coffre ne s'ouvre pas ; `null` sinon. */
  getTrouble(): DiaryTrouble | null;
  subscribe(listener: () => void): () => void;
  /** @returns Faux si le changement est refusé, ou n'a pas pu s'écrire dans les préférences. Le coffre répond plus tard. */
  change(edit: Edit): boolean;
  /** Au lancement, et à chaque retour de l'app : ouvre le coffre, ou finit ce qui a échoué. */
  open(): Promise<void>;
  /** Relit tout, coffre compris, après une restauration. */
  reload(): void;
  /**
   * Efface le coffre, puis le reste.
   * @param clearRest Vide les préférences. Sans lui, elles restent.
   */
  erase(clearRest?: () => void): Promise<DiaryErasure>;
  /** Attend la fin de ce qui est commencé. */
  settle(): Promise<void>;
};

const haveSameRest = (one: Diary, other: Diary): boolean =>
  Object.entries(omitSecrets(one)).every(([key, value]) => value === other[key as keyof Diary]);

/** @param onTrouble Un changement de la personne n'est pas gardé, ou est refusé. */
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
  let phase: Phase = 'closed';
  let trouble: DiaryTrouble | null = null;
  /** Changements faits avant que le coffre soit ouvert. */
  let waiting: Edit[] = [];
  /** Rangs du dernier changement, et du dernier que le coffre garde. */
  let changed = 0;
  let sealed = 0;
  /** Vrai si la personne attend que son changement soit gardé. */
  let isAwaited = false;
  let opening: Promise<void> | null = null;
  let flushing: Promise<void> | null = null;

  const publish = (next: Diary) => {
    diary = next;
    for (const listener of listeners) listener();
  };
  const tell = (what: DiaryTrouble) => {
    if (isAwaited) onTrouble(what);
    isAwaited = false;
  };

  /** Sans coffre, tout y va. Avec lui, l'ancienne copie y reste tant qu'elle n'est pas passée. */
  const writeRest = (next: Diary): boolean =>
    writeStoredJson(preferences, DIARY_KEY, hasVault ? { ...omitSecrets(next), ...former } : next);

  /** Relit le coffre, et n'ôte l'ancienne copie que s'il rend ce qu'il vient de garder. */
  async function dropFormer(kept: DiarySecrets): Promise<void> {
    if (former === null) return;
    const reading = await vault.open();
    if (reading.state !== 'readable') {
      phase = 'stuck';
      trouble = 'notOpened';
      if (sealed < changed) tell('notKept');
      return;
    }
    if (DIARY_CONTENT.serialize(reading.notebook) !== DIARY_CONTENT.serialize(kept)) return;
    const copy = former;
    former = null;
    if (!writeRest(diary) || findSecrets(readStored()) !== null) former = copy;
  }

  async function sealChanges(): Promise<void> {
    while (phase === 'open' && sealed < changed) {
      const rank = changed;
      const secrets = readSecrets(diary);
      const answer = await vault.seal(secrets);
      if (answer.isKept) {
        sealed = rank;
        if (sealed === changed) isAwaited = false;
        await dropFormer(secrets);
      } else if (rank === changed) {
        tell('notKept');
        return;
      }
    }
  }
  const flush = (): Promise<void> =>
    (flushing ??= sealChanges().finally(() => {
      flushing = null;
    }));

  function stick(what: DiaryTrouble, secrets: DiarySecrets): void {
    phase = 'stuck';
    trouble = what;
    waiting = [];
    publish({ ...diary, ...secrets });
    tell(what);
  }

  /** @returns Vrai s'il n'y a pas, ou plus, d'effacement à finir. */
  async function finishErasure(): Promise<boolean> {
    if (preferences.get(ERASURE_KEY) === null) return true;
    if ((await vault.erase()) !== 'erased') return false;
    preferences.remove(ERASURE_KEY);
    return true;
  }

  async function openVault(): Promise<void> {
    if (phase === 'open') return flush();
    phase = 'opening';
    if (!(await finishErasure())) return stick('notOpened', EMPTY_SECRETS);
    const reading = await vault.open();
    if (reading.state !== 'readable' && reading.state !== 'empty') {
      return stick(reading.state === 'unavailable' ? 'notOpened' : 'unreadable', former ?? EMPTY_SECRETS);
    }
    const kept = reading.state === 'readable' ? reading.notebook : EMPTY_SECRETS;
    const opened: Diary = { ...diary, ...(former === null ? kept : mergeSecrets(kept, former)) };
    const next = waiting.reduce((current, edit) => ({ ...diary, ...readSecrets(edit(current)) }), opened);
    waiting = [];
    phase = 'open';
    trouble = null;
    if (former !== null || !haveSameSecrets(next, kept)) changed += 1;
    publish(next);
    return flush();
  }
  const open = (): Promise<void> => {
    if (!hasVault || phase === 'erasing') return Promise.resolve();
    return (opening ??= openVault()
      .catch(() => stick('notOpened', former ?? EMPTY_SECRETS))
      .finally(() => {
        opening = null;
      }));
  };

  async function settle(): Promise<void> {
    while (opening !== null || flushing !== null) await (opening ?? flushing);
  }

  async function erase(clearRest?: () => void): Promise<DiaryErasure> {
    await settle();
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
    sealed = changed;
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
    const stored = readStored();
    former = hasVault ? findSecrets(stored) : null;
    publish(isRestLeft ? { ...stored, ...EMPTY_SECRETS } : stored);
    if (isRestLeft) return 'restLeft';
    if (answer === 'erased') await open();
    else stick('notOpened', EMPTY_SECRETS);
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
      const isRestSame = haveSameRest(next, diary);
      const isSecretSame = haveSameSecrets(next, diary);
      const isKept = hasVault && isRestSame ? true : writeRest(next);
      if (hasVault && !isSecretSame) {
        isAwaited = true;
        if (phase === 'open') changed += 1;
        else waiting.push(edit);
      }
      publish(next);
      if (hasVault && !isSecretSame) void open();
      return isKept;
    },
    open,
    reload() {
      const stored = readStored();
      if (hasVault) former = findSecrets(stored);
      publish(hasVault ? { ...stored, ...readSecrets(diary) } : stored);
      if (phase === 'open' && sealed === changed) phase = 'closed';
      void open();
    },
    erase,
    settle,
  };
}
