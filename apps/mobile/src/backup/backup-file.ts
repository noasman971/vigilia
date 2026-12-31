/**
 * Fichier de sauvegarde : format, écriture, contrôle (ADR 0012, sections 4.6 et 7). Module pur : aucun accès aux
 * fichiers ni aux préférences.
 *
 * Dedans : réglages, rappels, neuvaines, « Moi » (prénom, image, favoris, intentions, jours de prière), marques et notes
 * de la Bible et des livres, lectio divina et choix qui l'accompagnent. Jamais dedans : places dans la messe, l'office et le chapelet.
 * L'examen, le cahier et la date de confession n'y entrent que si la personne le demande ; sinon `excluded` le dit. Le
 * fichier n'est pas chiffré ; l'écran le dit avant l'envoi.
 *
 * Lire un fichier ne change rien : `readBackup` refuse, ou rend un contenu prêt pour `restoreBackup`.
 */
import { formatCivilDate, parseCivilDate } from '@vigilia/liturgy-engine';
import { omitSecrets, readSecrets, type DiarySecrets } from '../companion/diary-secrets.ts';
import { parseDiary, type Diary, type Lectio } from '../companion/diary.ts';
import { parsePersonal, type Personal } from '../personal/personal.ts';
import { isPortrait } from '../personal/personal-session.ts';
import {
  cleanName,
  MAX_NAME_LENGTH,
  parseSettings,
  REIGNING_POPE,
  type AppSettings,
  type NameForms,
} from '../preferences/settings.ts';
import { isRecord, type StoredList } from '../preferences/stored-json.ts';
import type { ReminderSettings } from '../reminders/reminders.ts';
import { parseReminderSettings } from '../reminders/stored-reminders.ts';
import { parseBibleNotes, type BibleNotes } from '../screens/bible/bible-notes.ts';
import { parseBookNotes, type BookNotes } from '../screens/books/book-notes.ts';

const BACKUP_FORMAT = 'vigilia-sauvegarde';

/**
 * Version écrite, et la plus récente que cette app sait lire. Un champ facultatif de plus ne la change pas. Passer à 2
 * demande une migration de 1 vers 2 dans `readBackup`, avec son test.
 */
export const BACKUP_VERSION = 1;

/**
 * Taille au-delà de laquelle un fichier n'est pas lu. Une vraie sauvegarde fait quelques Ko ; la plus grosse possible,
 * avec toutes les notes de la Bible et des livres à leur longueur la plus grande, vingt-cinq Mo environ.
 */
export const MAX_BACKUP_BYTES = 40_000_000;

/** Lectio divina, commentaire choisi, lieu et rappel de confession : ce que `Diary` garde hors du coffre chiffré. */
export type DiaryRest = Omit<Diary, keyof DiarySecrets>;

/** Ce qu'une sauvegarde contient. `Novena` : la forme gardée par les neuvaines, que ce module ne connaît pas. */
export type BackupContent<Novena> = {
  readonly settings: AppSettings;
  readonly reminders: ReminderSettings;
  readonly novenas: readonly Novena[];
  /** Écran « Moi ». `null` : un fichier d'avant le 26 décembre 2026 n'en dit rien. */
  readonly personal: Personal | null;
  /** Bible : version choisie, dernier chapitre, surlignages, signets et notes. `null` : idem. */
  readonly bibleNotes: BibleNotes | null;
  /** Livres : signets, surlignages et notes. `null` : un fichier d'avant le 31 décembre 2026 n'en dit rien. */
  readonly bookNotes: BookNotes | null;
  /** `null` : un fichier d'avant le 28 décembre 2026 n'en dit rien. */
  readonly diary: DiaryRest | null;
  /** Examen, cahier et date de confession, en clair dans le fichier. `null` : la personne ne les y a pas mis. */
  readonly confession: DiarySecrets | null;
};

/** Pourquoi un fichier est refusé. Un fichier vide, coupé ou abîmé est « not-a-backup ». */
export type BackupRefusal = 'too-large' | 'not-a-backup' | 'newer-version';

/** Ce que l'app n'a pas su lire dans un fichier accepté : à dire avant de restaurer. */
export type LeftAsideCount = {
  readonly reminders: number;
  readonly novenas: number;
  /** Noms du pape et de l'évêque. */
  readonly names: number;
  readonly favourites: number;
  readonly intentions: number;
  readonly prayedDays: number;
  /** Surlignages, signets et notes de la Bible. */
  readonly marks: number;
  /** Les mêmes, dans les livres. */
  readonly bookMarks: number;
  /** Jours, versets et notes de la lectio divina. */
  readonly lectio: number;
  /** Points de l'examen. */
  readonly faults: number;
  /** Notes du cahier. */
  readonly notes: number;
};

export type BackupReading<Novena> =
  | { readonly kind: 'refused'; readonly reason: BackupRefusal }
  | {
      readonly kind: 'ready';
      /** Jour de la sauvegarde, ou `null` si le fichier n'en donne pas un vrai. */
      readonly createdOn: string | null;
      readonly content: BackupContent<Novena>;
      readonly leftAside: LeftAsideCount;
    };

/**
 * Nom du fichier : « vigilia-sauvegarde-2026-12-25.json ».
 * @param createdOn Jour civil du téléphone.
 */
export function nameBackupFile(createdOn: string): string {
  return `${BACKUP_FORMAT}-${createdOn}.json`;
}

/** Une partie `null` ne s'écrit pas : elle manque alors, comme dans un fichier plus ancien. */
const omitMissing = (parts: Readonly<Record<string, object | null>>) =>
  Object.fromEntries(Object.entries(parts).filter(([, part]) => part !== null));

/**
 * Texte du fichier, en JSON lisible. Seuls les réglages connus y entrent.
 * @param createdOn Jour civil du téléphone : « 2026-12-25 ».
 */
export function formatBackup<Novena>(content: BackupContent<Novena>, createdOn: string): string {
  const { settings, reminders, novenas, personal, bibleNotes, bookNotes, diary, confession } = content;
  const file = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdOn,
    excluded: confession === null ? ['confession'] : [],
    data: {
      settings: parseSettings(settings),
      reminders,
      novenas,
      ...omitMissing({ personal, bibleNotes, bookNotes, diary, confession }),
    },
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/**
 * Vrai si le fichier est trop grand pour être lu. À demander avant d'en lire le contenu.
 * @param byteCount Taille en octets ; `null` si le téléphone ne la donne pas : `readBackup` contrôle encore après.
 */
export function isBackupTooLarge(byteCount: number | null): boolean {
  return byteCount !== null && byteCount > MAX_BACKUP_BYTES;
}

const BYTE_ORDER_MARK = 0xfeff;

/** Objet JSON du fichier, ou `null`. Un éditeur de texte a pu ajouter une marque d'ordre des octets en tête. */
function parseFile(text: string): Readonly<Record<string, unknown>> | null {
  try {
    const file: unknown = JSON.parse(text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text);
    return isRecord(file) ? file : null;
  } catch {
    return null;
  }
}

function readDate(stored: unknown): string | null {
  try {
    return typeof stored === 'string' ? formatCivilDate(parseCivilDate(stored)) : null;
  } catch {
    return null;
  }
}

/**
 * Vrai si la saisie a pu garder ce nom : longueur bornée, et `cleanName` n'y change rien. Un nom fait de blancs
 * ôterait « N. » du canon sans rien mettre à la place.
 */
const isTypableName = ({ accusative, ablative }: NameForms): boolean =>
  [accusative, ablative].every((form) => form.length <= MAX_NAME_LENGTH && form === cleanName(form));

const NO_NAME: NameForms = { accusative: '', ablative: '' };

/**
 * Réglages du fichier. Un nom que l'app n'aurait pas pu écrire est laissé de côté sous ses deux formes : le pape régnant, et
 * « N. » pour l'évêque.
 */
function readSettings(stored: unknown) {
  const settings = parseSettings(stored);
  const popeName = isTypableName(settings.popeName) ? settings.popeName : REIGNING_POPE.latin;
  const bishopName = isTypableName(settings.bishopName) ? settings.bishopName : NO_NAME;
  const names = Number(popeName !== settings.popeName) + Number(bishopName !== settings.bishopName);
  return { settings: { ...settings, popeName, bishopName }, names };
}

/** Combien d'éléments d'une liste n'ont pas pu se lire. */
const countLost = (stored: unknown, kept: readonly unknown[]): number =>
  Array.isArray(stored) ? stored.length - kept.length : 0;

/** « Moi », et ce qui n'a pas pu s'y lire. `undefined` : le fichier n'a pas cette partie. */
function readPersonal(stored: unknown) {
  if (stored === undefined) return { personal: null, favourites: 0, intentions: 0, prayedDays: 0 };
  const personal = parsePersonal(stored, isPortrait);
  const source = stored as Readonly<Record<keyof Personal, unknown>>;
  return {
    personal,
    favourites: countLost(source.favourites, personal.favourites),
    intentions: countLost(source.intentions, personal.intentions),
    prayedDays: countLost(source.prayedDays, personal.prayedDays),
  };
}

/** Marques et notes de la Bible, et ce qui n'a pas pu s'y lire. `undefined` : le fichier n'a pas cette partie. */
function readBibleNotes(stored: unknown) {
  if (stored === undefined) return { bibleNotes: null, marks: 0 };
  const bibleNotes = parseBibleNotes(stored);
  return { bibleNotes, marks: countLost((stored as Readonly<BibleNotes>).marks, bibleNotes.marks) };
}

/** La même chose pour les livres. */
function readBookNotes(stored: unknown) {
  if (stored === undefined) return { bookNotes: null, bookMarks: 0 };
  const bookNotes = parseBookNotes(stored);
  return { bookNotes, bookMarks: countLost((stored as Readonly<BookNotes>).marks, bookNotes.marks) };
}

const LECTIO_RECORDS = ['read', 'kept', 'notes', 'steps'] as const satisfies readonly (keyof Lectio)[];

/** Combien d'entrées d'un objet n'ont pas pu se lire. */
const countLostEntries = (stored: unknown, kept: object): number =>
  isRecord(stored) ? Object.keys(stored).length - Object.keys(kept).length : 0;

/** Lectio divina et ses choix, et ce qui n'a pas pu s'y lire. `undefined` : le fichier n'a pas cette partie. */
function readDiaryRest(stored: unknown): { readonly diary: DiaryRest | null; readonly lectio: number } {
  if (stored === undefined) return { diary: null, lectio: 0 };
  const diary = omitSecrets(parseDiary(stored));
  const { lectio } = stored as Readonly<Record<'lectio', Readonly<Record<string, unknown>>>>;
  const lost = LECTIO_RECORDS.map((name) => countLostEntries(lectio[name], diary.lectio[name]));
  return { diary, lectio: lost.reduce((total, count) => total + count, 0) };
}

/** Examen, cahier et date, et ce qui n'a pas pu s'y lire. `undefined` : le fichier n'a pas cette partie. */
function readConfession(stored: unknown) {
  if (stored === undefined) return { confession: null, faults: 0, notes: 0 };
  const confession = readSecrets(parseDiary(stored));
  const { faults, notebook } = stored as Readonly<Record<keyof DiarySecrets, unknown>>;
  return {
    confession,
    faults: countLostEntries(faults, confession.faults),
    notes: countLost(notebook, confession.notebook),
  };
}

/** Listes et objets qu'une partie facultative a toujours : s'il en manque un, le fichier est abîmé. */
const PART_SHAPES = {
  personal: { lists: ['favourites', 'intentions', 'prayedDays'], records: [] },
  bibleNotes: { lists: ['marks'], records: [] },
  bookNotes: { lists: ['marks'], records: [] },
  diary: { lists: [], records: ['lectio'] },
  confession: { lists: ['notebook'], records: ['faults'] },
} as const satisfies Record<
  string,
  { readonly lists: readonly string[]; readonly records: readonly string[] }
>;

/** Vrai si chaque partie facultative est absente, ou entière : une liste perdue viderait celle du téléphone. */
const areWholeParts = (data: Readonly<Record<string, unknown>>): boolean =>
  Object.entries(PART_SHAPES).every(([name, { lists, records }]) => {
    const part = data[name];
    if (part === undefined) return true;
    return (
      isRecord(part) &&
      lists.every((list) => Array.isArray(part[list])) &&
      records.every((record) => isRecord(part[record]))
    );
  });

const refuse = (reason: BackupRefusal) => ({ kind: 'refused', reason }) as const;

/**
 * Contrôle un fichier choisi par la personne, et en lit le contenu. Le format d'abord, puis la version, puis les trois
 * parties et la liste des rappels, que `formatBackup` écrit toujours : s'il en manque une, le fichier est abîmé et
 * refusé, car la restaurer viderait ce que le téléphone garde. « Moi », la Bible, les livres et la lectio peuvent manquer (fichier plus
 * ancien), l'examen et le cahier aussi (la personne ne les y a pas mis) : ceux du téléphone restent alors.
 * Dans une partie, un réglage faux reprend sa valeur de départ ; un rappel, une neuvaine, une intention ou une marque de
 * forme inconnue est laissé de côté et compté.
 * @param text Texte du fichier.
 * @param readNovenas Lecture tolérante de la liste des neuvaines.
 */
export function readBackup<Novena>(
  text: string,
  readNovenas: (stored: unknown) => StoredList<Novena>,
): BackupReading<Novena> {
  // Un texte UTF-8 n'a jamais plus de signes que d'octets : la même borne vaut.
  if (isBackupTooLarge(text.length)) return refuse('too-large');
  const file = parseFile(text);
  if (file === null || file.format !== BACKUP_FORMAT) return refuse('not-a-backup');
  const { version, data } = file;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return refuse('not-a-backup');
  if (version > BACKUP_VERSION) return refuse('newer-version');
  if (
    !isRecord(data) ||
    !isRecord(data.settings) ||
    !isRecord(data.reminders) ||
    !Array.isArray(data.reminders.reminders) ||
    !Array.isArray(data.novenas) ||
    !areWholeParts(data)
  ) {
    return refuse('not-a-backup');
  }
  const { settings, names } = readSettings(data.settings);
  const reminders = parseReminderSettings(data.reminders);
  const novenas = readNovenas(data.novenas);
  const { personal, ...lost } = readPersonal(data.personal);
  const { bibleNotes, marks } = readBibleNotes(data.bibleNotes);
  const { bookNotes, bookMarks } = readBookNotes(data.bookNotes);
  const { diary, lectio } = readDiaryRest(data.diary);
  const { confession, faults, notes } = readConfession(data.confession);
  return {
    kind: 'ready',
    createdOn: readDate(file.createdOn),
    content: {
      ...{ settings, reminders: reminders.settings, novenas: novenas.kept },
      ...{ personal, bibleNotes, bookNotes, diary, confession },
    },
    leftAside: {
      ...{ reminders: reminders.leftAside, novenas: novenas.leftAside, names, ...lost, marks },
      ...{ bookMarks, lectio, faults, notes },
    },
  };
}
