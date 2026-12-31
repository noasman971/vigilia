/** Corrige une église après un signalement. La correction tient jusqu'à ce que le site de la paroisse change. */
import { readSiteTimes } from './export-times.ts';
import { readNow, type Store } from './store.ts';
import type { TimeRule } from './types.ts';

const ALL_DAYS = 0b1111111;
const DAY_MINUTES = 1440;
const NOTE_LENGTH = 200;

const isWithin = (value: unknown, least: number, most: number): boolean =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most;

const isRule = (rule: unknown): rule is TimeRule =>
  Array.isArray(rule) &&
  isWithin(rule[0], 1, ALL_DAYS) &&
  isWithin(rule[1], 0, DAY_MINUTES - 1) &&
  (rule[2] === 0 || (isWithin(rule[2], 1, DAY_MINUTES) && rule[2] > rule[1])) &&
  isWithin(rule[3], -1, 5);

export type Correction = {
  readonly place: string;
  /** Vide : plus d'horaire connu, l'ancien est retiré. */
  readonly rules: unknown;
  readonly note?: string;
  /** Où l'horaire a été vérifié. */
  readonly proof: string;
};

export function correctTimes(store: Store, { place, rules, note = '', proof }: Correction): void {
  if (store.find('SELECT 1 FROM places WHERE id = ?', place) === undefined)
    throw new Error('Choisissez l’église concernée.');
  if (proof.trim() === '') throw new Error('Dites où vous avez vérifié : le site, un appel, le bulletin.');
  if (!Array.isArray(rules) || !rules.every(isRule))
    throw new Error('Un horaire est incomplet, ou finit avant de commencer.');
  const against = readSiteTimes(store).get(place)?.rules ?? [];
  store.run(
    'INSERT OR REPLACE INTO corrections VALUES (?, ?, ?, ?, ?, ?)',
    ...[place, JSON.stringify(rules), note.trim().slice(0, NOTE_LENGTH), proof.trim().slice(0, NOTE_LENGTH)],
    ...[JSON.stringify(against), readNow()],
  );
}

export const forgetCorrection = (store: Store, place: string): number =>
  store.run('DELETE FROM corrections WHERE place = ?', place);
