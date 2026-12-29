/**
 * Carnet de confession : ce qu'il garde, ses bornes, et les notes devenues vieilles (ADR 0013, sections 3 et 5.4).
 * Pur. Rien n'est écrit ici : le coffre chiffré est le lot C2, et aucun écran n'ouvre encore ce carnet.
 *
 * Une page de texte, le jour de sa dernière écriture et, si la personne le demande, le jour de sa dernière confession.
 * Jamais un nombre de notes ou de confessions, un historique, un nom ni un lieu.
 */
import { addDays } from '../liturgy/day-view.ts';
import { isRecord } from '../preferences/stored-json.ts';
import type { VaultContent } from './vault-port.ts';
import { CAN_KEEP_CONFESSION_DAY, OLD_NOTES_AFTER_DAYS } from './owner-choices.ts';

/** Taille du texte scellé, en octets : seize blocs de 4 096. Au-delà, la page refuse la suite. */
export const MAX_NOTEBOOK_BYTES = 65_536;

/** Point 16 : une page de texte libre, et non une liste. Le jour part avec le texte. */
export type NotesPage = {
  readonly text: string;
  /** Jour de la dernière écriture, ou du dernier « Garder » : « 2026-12-25 ». */
  readonly writtenOn: string;
};

export type Notebook = {
  /** `null` : page vide. */
  readonly notes: NotesPage | null;
  /** « 2026-12-25 », ou `null` : pas demandé, ou ôté à la main. */
  readonly lastConfession: string | null;
};

export const EMPTY_NOTEBOOK: Notebook = { notes: null, lastConfession: null };

/** JSON que le coffre scelle. */
export const serializeNotebook = ({ notes, lastConfession }: Notebook): string =>
  JSON.stringify({ notes, lastConfession });

/** Vrai pour un jour qui existe, écrit « 2026-12-25 ». */
function isDay(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return addDays(value, 0) === value;
  } catch {
    return false;
  }
}

/** Page relue ; `undefined` si elle est abîmée. */
function readNotes(stored: unknown): NotesPage | null | undefined {
  if (stored === null) return null;
  if (!isRecord(stored)) return undefined;
  const { text, writtenOn } = stored;
  return typeof text === 'string' && isDay(writtenOn) ? { text, writtenOn } : undefined;
}

/**
 * Carnet relu, blancs de fin compris : le coffre complète le JSON par des espaces.
 * @returns `null` si un champ ne convient pas. L'app dit alors que le carnet ne s'ouvre pas : un texte partiel passerait
 * pour le texte entier, et l'écriture suivante perdrait le reste.
 */
export function parseNotebook(json: string): Notebook | null {
  let stored: unknown;
  try {
    stored = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(stored)) return null;
  const notes = readNotes(stored.notes);
  const { lastConfession } = stored;
  if (notes === undefined || !(lastConfession === null || isDay(lastConfession))) return null;
  return { notes, lastConfession };
}

/** Vrai si rien n'est à garder. */
const isEmpty = ({ notes, lastConfession }: Notebook): boolean => notes === null && lastConfession === null;

/** La page de notes, comme contenu du coffre. */
export const NOTEBOOK_CONTENT: VaultContent<Notebook> = {
  maxBytes: MAX_NOTEBOOK_BYTES,
  serialize: serializeNotebook,
  parse: parseNotebook,
  isEmpty,
};

/** Taille en UTF-8. Comptée ici : rien n'assure `TextEncoder` dans l'app. */
function countUtf8Bytes(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Vrai si le carnet tient dans le coffre. */
export const fitsInVault = (notebook: Notebook): boolean =>
  countUtf8Bytes(serializeNotebook(notebook)) <= MAX_NOTEBOOK_BYTES;

/**
 * Remplace le texte de la page. Des blancs seuls valent une page vide. Le même texte ne change pas le jour : ouvrir la
 * page sans rien y changer n'est pas écrire.
 * @param today Jour du téléphone.
 * @returns `null` si le texte ne tient pas : le carnet d'avant reste, et l'écran le dit.
 */
export function writeNotes(notebook: Notebook, text: string, today: string): Notebook | null {
  if (text === notebook.notes?.text) return notebook;
  const notes = text.trim() === '' ? null : { text, writtenOn: today };
  const written = { ...notebook, notes };
  return fitsInVault(written) ? written : null;
}

/** Vrai si les notes ont plus de `OLD_NOTES_AFTER_DAYS` jours. Jamais si l'horloge du téléphone a reculé. */
export function areNotesOld({ notes }: Notebook, today: string): boolean {
  if (notes === null || OLD_NOTES_AFTER_DAYS === null) return false;
  return addDays(notes.writtenOn, OLD_NOTES_AFTER_DAYS) < today;
}

/** « Garder », sous de vieilles notes : elles repartent d'aujourd'hui, et rien d'autre ne se retient. */
export const keepOldNotes = (notebook: Notebook, today: string): Notebook =>
  notebook.notes === null ? notebook : { ...notebook, notes: { ...notebook.notes, writtenOn: today } };

/**
 * Ce qu'une **nouvelle** clé et une base neuve reçoivent une fois les notes effacées, après la confession (point 4 : rien
 * ne s'efface sans que la personne le demande). Jamais une note.
 * @param keepsDay Vrai si la personne demande que l'app garde ce jour.
 * @returns `null` s'il n'y a rien à garder : rien ne se recrée.
 */
export const startAfterConfession = (keepsDay: boolean, today: string): Notebook | null =>
  CAN_KEEP_CONFESSION_DAY && keepsDay ? { notes: null, lastConfession: today } : null;

/** Le jour de la confession, ôté à la main. Les notes restent. */
export const forgetConfessionDay = (notebook: Notebook): Notebook => ({ ...notebook, lastConfession: null });
