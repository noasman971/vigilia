/**
 * Ce que le lecteur garde pour lui : son examen, son cahier, sa lectio divina, le commentaire choisi. Tout reste sur le
 * téléphone. Module pur : forme, valeurs de départ, lecture d'un enregistrement, changements.
 */
import type { Place } from '../churches/church-types.ts';
import { isRecord } from '../preferences/stored-json.ts';
import { NO_REMINDER, parseConfessionReminder, type ConfessionReminder } from './confession-reminder.ts';

/** Clé de l'enregistrement dans la base des préférences. */
export const DIARY_KEY = 'diary.v1';

export const COMMENTATORS = ['fillion', 'tours', 'crampon', 'vigouroux', 'peres'] as const;
export type Commentator = (typeof COMMENTATORS)[number];

export const NOTE_KINDS = ['Résolution', 'Conseil reçu', 'Pénitence', 'Note'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

/** Faute cochée : combien de fois ; `text` si le lecteur l'a écrite lui-même. */
export type Fault = { readonly count: number; readonly text?: string };

export type NotebookNote = {
  readonly id: string;
  readonly kind: string;
  /** « 27 décembre ». */
  readonly date: string;
  readonly text: string;
  readonly isDone: boolean;
};

/** Verset gardé pendant une lectio : « jn|1|14 ». */
export type KeptVerse = string;

export type Lectio = {
  /** Jour du plan, de 1 à 260 ; 261 : le plan est fini. */
  readonly day: number;
  /** Jours lus, avec leur date. */
  readonly read: Readonly<Record<string, string>>;
  readonly kept: Readonly<Record<string, readonly KeptVerse[]>>;
  readonly notes: Readonly<Record<string, string>>;
  /** Temps où un jour commencé s'est arrêté : 0 Ancien Testament, 1 Nouveau, 2 méditer, 3 prier, 4 contempler. */
  readonly steps: Readonly<Record<string, number>>;
  /** Minutes de silence. */
  readonly silence: number;
};

export type Diary = {
  /** Par question, « c4.2 ». */
  readonly faults: Readonly<Record<string, Fault>>;
  /** Date de la dernière confession, `2026-12-26` ; vide : inconnue. */
  readonly lastConfession: string;
  readonly notebook: readonly NotebookNote[];
  readonly lectio: Lectio;
  readonly commentator: Commentator | null;
  /** Image d'un verset : de nuit. */
  readonly isCardDark: boolean;
  /** Lieu d'où l'on cherche une église ; `null` : aucun choix. */
  readonly place: Place | null;
  /** Seulement les églises de la messe traditionnelle. */
  readonly onlyTraditional: boolean;
  readonly reminder: ConfessionReminder;
};

export const LECTIO_DAYS = 260;

export const EMPTY_DIARY: Diary = {
  faults: {},
  lastConfession: '',
  notebook: [],
  lectio: { day: 1, read: {}, kept: {}, notes: {}, steps: {}, silence: 5 },
  commentator: 'fillion',
  isCardDark: false,
  place: null,
  onlyTraditional: false,
  reminder: NO_REMINDER,
};

export const MAX_NOTE = 2000;
const MAX_NOTES = 500;

const isText = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

function readRecord<T>(stored: unknown, isRight: (value: unknown) => value is T): Record<string, T> {
  const entries = isRecord(stored) ? Object.entries(stored) : [];
  return Object.fromEntries(entries.filter((entry): entry is [string, T] => isRight(entry[1])));
}

export const isFault = (value: unknown): value is Fault =>
  isRecord(value) &&
  isCount(value.count) &&
  value.count > 0 &&
  (value.text === undefined || isText(value.text));
const isVerses = (value: unknown): value is KeptVerse[] => Array.isArray(value) && value.every(isText);
export const isNote = (value: unknown): value is NotebookNote =>
  isRecord(value) &&
  isText(value.id) &&
  isText(value.kind) &&
  isText(value.date) &&
  isText(value.text) &&
  typeof value.isDone === 'boolean';

/** « 2026-12-26 ». */
export const isConfessionDate = (value: unknown): value is string =>
  isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value);

const isPlace = (value: unknown): value is Place =>
  isRecord(value) && isText(value.name) && Number.isFinite(value.lat) && Number.isFinite(value.lon);

function parseLectio(stored: unknown): Lectio {
  const source = isRecord(stored) ? stored : {};
  const { day, silence } = source;
  return {
    day: isCount(day) && day >= 1 && day <= LECTIO_DAYS + 1 ? day : 1,
    read: readRecord(source.read, isText),
    kept: readRecord(source.kept, isVerses),
    notes: readRecord(source.notes, isText),
    steps: readRecord(source.steps, isCount),
    silence: isCount(silence) && silence > 0 ? silence : EMPTY_DIARY.lectio.silence,
  };
}

/** Lit un enregistrement de forme inconnue ; ce qui est abîmé reprend sa valeur de départ, sans perdre le reste. */
export function parseDiary(stored: unknown): Diary {
  const source = isRecord(stored) ? stored : {};
  const { commentator, lastConfession, notebook } = source;
  const isKnown = commentator === null || COMMENTATORS.includes(commentator as Commentator);
  return {
    faults: readRecord(source.faults, isFault),
    lastConfession: isConfessionDate(lastConfession) ? lastConfession : '',
    notebook: Array.isArray(notebook) ? notebook.filter(isNote).slice(0, MAX_NOTES) : [],
    lectio: parseLectio(source.lectio),
    commentator: isKnown ? (commentator as Commentator | null) : EMPTY_DIARY.commentator,
    isCardDark: source.isCardDark === true,
    place: isPlace(source.place) ? source.place : null,
    onlyTraditional: source.onlyTraditional === true,
    reminder: parseConfessionReminder(source.reminder),
  };
}

const without = <T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key));

export const countFaults = ({ faults }: Diary): number => Object.keys(faults).length;

/** Coche une question, ou la décoche. */
export function toggleFault(diary: Diary, id: string): Diary {
  const isChecked = id in diary.faults;
  return {
    ...diary,
    faults: isChecked ? without(diary.faults, id) : { ...diary.faults, [id]: { count: 1 } },
  };
}

/** Change le nombre de fois ; jamais moins d'une. */
export function countFault(diary: Diary, id: string, change: number): Diary {
  const fault = diary.faults[id];
  if (fault === undefined) return diary;
  return {
    ...diary,
    faults: { ...diary.faults, [id]: { ...fault, count: Math.max(1, fault.count + change) } },
  };
}

export const addOwnFault = (diary: Diary, id: string, typed: string): Diary =>
  typed.trim() === ''
    ? diary
    : { ...diary, faults: { ...diary.faults, [id]: { count: 1, text: typed.trim() } } };

/** La confession est faite : la liste s'efface, sa date reste. */
export const finishConfession = (diary: Diary, today: string): Diary => ({
  ...diary,
  faults: {},
  lastConfession: today,
});

export const addNote = (diary: Diary, note: Omit<NotebookNote, 'isDone'>): Diary =>
  note.text.trim() === ''
    ? diary
    : {
        ...diary,
        notebook: [{ ...note, text: note.text.trim(), isDone: false }, ...diary.notebook].slice(0, MAX_NOTES),
      };

export const toggleNote = (diary: Diary, id: string): Diary => ({
  ...diary,
  notebook: diary.notebook.map((note) => (note.id === id ? { ...note, isDone: !note.isDone } : note)),
});

export const removeNote = (diary: Diary, id: string): Diary => ({
  ...diary,
  notebook: diary.notebook.filter((note) => note.id !== id),
});

const editLectio = (diary: Diary, change: Partial<Lectio>): Diary => ({
  ...diary,
  lectio: { ...diary.lectio, ...change },
});

export const isNewLectio = ({ lectio }: Diary): boolean =>
  lectio.day === 1 &&
  Object.keys(lectio.read).length === 0 &&
  Object.keys(lectio.kept).length === 0 &&
  (lectio.steps[1] ?? 0) === 0;

export function toggleKeptVerse(diary: Diary, day: number, verse: KeptVerse): Diary {
  const kept = diary.lectio.kept[day] ?? [];
  const next = kept.includes(verse) ? kept.filter((other) => other !== verse) : [...kept, verse];
  return editLectio(diary, { kept: { ...diary.lectio.kept, [day]: next } });
}

export const setLectioStep = (diary: Diary, day: number, step: number): Diary =>
  editLectio(diary, { steps: { ...diary.lectio.steps, [day]: step } });
export const setLectioDay = (diary: Diary, day: number): Diary => editLectio(diary, { day });
export const setSilence = (diary: Diary, silence: number): Diary => editLectio(diary, { silence });
export const writeLectioNote = (diary: Diary, day: number, text: string): Diary =>
  editLectio(diary, { notes: { ...diary.lectio.notes, [day]: text } });

/** Finit un jour : il est lu, ses versets s'effacent, et le plan avance si c'était le jour en cours. */
export function finishLectioDay(diary: Diary, day: number, today: string): Diary {
  const { lectio } = diary;
  const read = { ...lectio.read, [day]: today };
  let next = lectio.day;
  if (day === next) while (String(next) in read) next += 1;
  return editLectio(diary, {
    read,
    day: next,
    steps: without(lectio.steps, String(day)),
    kept: without(lectio.kept, String(day)),
    notes: without(lectio.notes, String(day)),
  });
}

export const restartLectio = (diary: Diary): Diary =>
  editLectio(diary, { day: 1, read: {}, kept: {}, notes: {}, steps: {} });
