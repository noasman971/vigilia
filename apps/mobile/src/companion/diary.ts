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

/**
 * Faute cochée : combien de fois ; `text` si le lecteur l'a écrite lui-même. `question` : ce que demandait l'examen, car
 * une autre question peut prendre sa place. Une faute gardée avant le 28 décembre 2026 ne l'a pas.
 */
export type Fault = { readonly count: number; readonly text?: string; readonly question?: string };

/** Faute à cocher, à compter ou à retirer : la place de la question, et la question même si on la sait. */
export type FaultMark = { readonly id: string; readonly question?: string };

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

/** Lectio du jour, commencée ou priée. */
export type DayLectio = {
  /** Temps où elle s'est arrêtée : 0 lire, 1 méditer, 2 prier, 3 contempler, 4 agir. */
  readonly stage: number;
  readonly kept: readonly KeptVerse[];
  readonly note: string;
  /** Résolution écrite par la personne ; vide : celle que propose la méditation. */
  readonly resolution: string;
  /** Vrai : priée jusqu'au bout. */
  readonly isPrayed: boolean;
};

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
  /** Lectio du jour, par date : « 2026-12-30 ». À part du plan : ses jours lus ne se comptent pas ensemble. */
  readonly daily: Readonly<Record<string, DayLectio>>;
};

export type Diary = {
  /** Par place dans l'examen, « c4.2 » ; « c4.2 » et la question, si une autre tenait déjà cette place (`findFaultKey`). */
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
  lectio: { day: 1, read: {}, kept: {}, notes: {}, steps: {}, silence: 5, daily: {} },
  commentator: 'fillion',
  isCardDark: false,
  place: null,
  onlyTraditional: false,
  reminder: NO_REMINDER,
};

export const MAX_NOTE = 2000;
/** Au-delà, l'écran ne propose plus d'écrire. Une note écrite, elle, ne s'ôte jamais pour faire de la place. */
export const MAX_NOTES = 500;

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
  (value.text === undefined || isText(value.text)) &&
  (value.question === undefined || isText(value.question));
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

/** Dernier des cinq temps de la lectio du jour. */
export const LAST_DAY_STAGE = 4;

const isDayLectio = (value: unknown): value is DayLectio =>
  isRecord(value) &&
  isCount(value.stage) &&
  value.stage >= 0 &&
  value.stage <= LAST_DAY_STAGE &&
  isVerses(value.kept) &&
  isText(value.note) &&
  isText(value.resolution) &&
  typeof value.isPrayed === 'boolean';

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
    daily: readRecord(source.daily, isDayLectio),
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
    notebook: Array.isArray(notebook) ? notebook.filter(isNote) : [],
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

/**
 * Clé de cette faute dans `Diary`. Elle se cherche à chaque changement : rejoué sur ce que le coffre gardait d'un examen
 * plus ancien, il trouve peut-être la même question ailleurs, ou une autre à sa place, à laquelle ne pas toucher.
 */
function findFaultKey({ faults }: Diary, { id, question }: FaultMark): string {
  if (question === undefined) return id;
  const kept = Object.keys(faults).find((key) => faults[key]?.question === question);
  return kept ?? (faults[id]?.question === undefined ? id : `${id} ${question}`);
}

/**
 * Coche une question. Déjà cochée, elle garde son nombre : le changement peut se rejouer sur ce que le coffre gardait, et
 * que l'écran ne montrait pas encore.
 */
export function checkFault(diary: Diary, mark: FaultMark): Diary {
  const key = findFaultKey(diary, mark);
  if (key in diary.faults) return diary;
  return { ...diary, faults: { ...diary.faults, [key]: { count: 1, question: mark.question } } };
}

export function removeFault(diary: Diary, mark: FaultMark): Diary {
  const key = findFaultKey(diary, mark);
  return key in diary.faults ? { ...diary, faults: without(diary.faults, key) } : diary;
}

/** Change le nombre de fois ; jamais moins d'une. */
export function countFault(diary: Diary, mark: FaultMark, change: number): Diary {
  const key = findFaultKey(diary, mark);
  const fault = diary.faults[key];
  if (fault === undefined) return diary;
  return {
    ...diary,
    faults: { ...diary.faults, [key]: { ...fault, count: Math.max(1, fault.count + change) } },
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
        notebook: [{ ...note, text: note.text.trim(), isDone: false }, ...diary.notebook],
      };

export const markNote = (diary: Diary, id: string, isDone: boolean): Diary => ({
  ...diary,
  notebook: diary.notebook.map((note) => (note.id === id ? { ...note, isDone } : note)),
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

const NEW_DAY: DayLectio = { stage: 0, kept: [], note: '', resolution: '', isPrayed: false };

/** Lectio d'une date ; jamais ouverte, elle est au début. */
export const readDayLectio = ({ lectio }: Diary, date: string): DayLectio => lectio.daily[date] ?? NEW_DAY;

/** Vrai : commencée, et pas finie. */
export const isDayLectioStarted = ({ stage, kept, note, resolution }: DayLectio): boolean =>
  stage > 0 || kept.length > 0 || note !== '' || resolution !== '';

export const changeDayLectio = (diary: Diary, date: string, change: Partial<DayLectio>): Diary =>
  editLectio(diary, {
    daily: { ...diary.lectio.daily, [date]: { ...readDayLectio(diary, date), ...change } },
  });

/** Garde un verset pour la prière, ou le laisse. */
export function toggleDayVerse(diary: Diary, date: string, verse: KeptVerse): Diary {
  const { kept } = readDayLectio(diary, date);
  return changeDayLectio(diary, date, {
    kept: kept.includes(verse) ? kept.filter((other) => other !== verse) : [...kept, verse],
  });
}

/**
 * Finit la lectio d'une date : elle est priée, et ce qui s'y écrivait s'efface. `notes`, déjà prêtes, vont au cahier ; une
 * résolution qui y est encore à tenir ne s'écrit pas deux fois.
 */
export function finishDayLectio(
  diary: Diary,
  date: string,
  notes: readonly Omit<NotebookNote, 'isDone'>[],
): Diary {
  const written = notes.reduce((current, note) => {
    const isKnown = current.notebook.some(
      ({ kind, text, isDone }) =>
        kind === 'Résolution' && note.kind === kind && !isDone && text === note.text.trim(),
    );
    return isKnown ? current : addNote(current, note);
  }, diary);
  return changeDayLectio(written, date, { ...NEW_DAY, isPrayed: true });
}
