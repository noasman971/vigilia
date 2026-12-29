/**
 * Ce que le coffre chiffré garde de `Diary` : l'examen, le cahier et la date de la dernière confession. Pur.
 * Le reste (lectio divina, commentateur, lieu, rappel) reste dans les préférences.
 */
import type { VaultContent } from '../confession/vault-port.ts';
import { isRecord } from '../preferences/stored-json.ts';
import { isConfessionDate, isFault, isNote, type Diary } from './diary.ts';

export type DiarySecrets = Pick<Diary, 'faults' | 'lastConfession' | 'notebook'>;

export const EMPTY_SECRETS: DiarySecrets = { faults: {}, lastConfession: '', notebook: [] };

export const readSecrets = ({ faults, lastConfession, notebook }: DiarySecrets): DiarySecrets => ({
  faults,
  lastConfession,
  notebook,
});

/** Le reste, seul à s'écrire dans les préférences. */
export function omitSecrets(diary: Diary): Omit<Diary, keyof DiarySecrets> {
  const { faults: _faults, lastConfession: _date, notebook: _notebook, ...rest } = diary;
  return rest;
}

export const haveSameSecrets = (one: DiarySecrets, other: DiarySecrets): boolean =>
  one.faults === other.faults &&
  one.lastConfession === other.lastConfession &&
  one.notebook === other.notebook;

const isEmpty = ({ faults, lastConfession, notebook }: DiarySecrets): boolean =>
  Object.keys(faults).length === 0 && lastConfession === '' && notebook.length === 0;

/** `null` s'il n'y a rien : une ancienne copie vide n'a pas à passer au coffre. */
export const findSecrets = (diary: Diary): DiarySecrets | null =>
  isEmpty(diary) ? null : readSecrets(diary);

function parse(json: string): DiarySecrets | null {
  let stored: unknown;
  try {
    stored = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(stored) || !isRecord(stored.faults)) return null;
  const { faults, lastConfession, notebook } = stored;
  const isWhole =
    Object.values(faults).every(isFault) &&
    (lastConfession === '' || isConfessionDate(lastConfession)) &&
    Array.isArray(notebook) &&
    notebook.every(isNote);
  return isWhole ? ({ faults, lastConfession, notebook } as DiarySecrets) : null;
}

/** Cinq cents notes de deux mille signes tiennent largement. */
const MAX_BYTES = 16 * 1024 * 1024;

export const DIARY_CONTENT: VaultContent<DiarySecrets> = {
  maxBytes: MAX_BYTES,
  serialize: (secrets) => JSON.stringify(readSecrets(secrets)),
  parse,
  isEmpty,
};

/**
 * Réunit le coffre et une ancienne copie des préférences : une version précédente de l'app a pu y écrire après le
 * déplacement. Le même point ou la même note : le coffre l'emporte.
 */
export function mergeSecrets(kept: DiarySecrets, former: DiarySecrets): DiarySecrets {
  const known = new Set(kept.notebook.map(({ id }) => id));
  return {
    faults: { ...former.faults, ...kept.faults },
    lastConfession: former.lastConfession > kept.lastConfession ? former.lastConfession : kept.lastConfession,
    notebook: [...kept.notebook, ...former.notebook.filter(({ id }) => !known.has(id))],
  };
}
