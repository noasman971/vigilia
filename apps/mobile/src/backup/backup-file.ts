/**
 * Fichier de sauvegarde : format, écriture, contrôle (ADR 0012, sections 4.6 et 7). Module pur : aucun accès aux
 * fichiers ni aux préférences.
 *
 * Dedans : réglages, rappels, neuvaines. Jamais dedans : places dans la messe, l'office et le chapelet, et le carnet de
 * confession à venir, que `excluded` nomme déjà. Le fichier n'est pas chiffré ; l'écran le dit avant l'envoi.
 *
 * Lire un fichier ne change rien : `readBackup` refuse, ou rend un contenu prêt pour `restoreBackup`.
 */
import { formatCivilDate, parseCivilDate } from '@vigilia/liturgy-engine';
import {
  cleanName,
  MAX_NAME_LENGTH,
  parseSettings,
  type AppSettings,
  type NameForms,
} from '../preferences/settings.ts';
import { isRecord, type StoredList } from '../preferences/stored-json.ts';
import type { ReminderSettings } from '../reminders/reminders.ts';
import { parseReminderSettings } from '../reminders/stored-reminders.ts';

const BACKUP_FORMAT = 'vigilia-sauvegarde';

/**
 * Version écrite, et la plus récente que cette app sait lire. Un champ facultatif de plus ne la change pas. Passer à 2
 * demande une migration de 1 vers 2 dans `readBackup`, avec son test.
 */
export const BACKUP_VERSION = 1;

/** Taille au-delà de laquelle un fichier n'est pas lu : une vraie sauvegarde fait quelques Ko. */
export const MAX_BACKUP_BYTES = 1_000_000;

/** Ce qu'une sauvegarde contient. `Novena` : la forme gardée par les neuvaines, que ce module ne connaît pas. */
export type BackupContent<Novena> = {
  readonly settings: AppSettings;
  readonly reminders: ReminderSettings;
  readonly novenas: readonly Novena[];
};

/** Pourquoi un fichier est refusé. Un fichier vide, coupé ou abîmé est « not-a-backup ». */
export type BackupRefusal = 'too-large' | 'not-a-backup' | 'newer-version';

/** Ce que l'app n'a pas su lire dans un fichier accepté : à dire avant de restaurer. */
export type LeftAsideCount = {
  readonly reminders: number;
  readonly novenas: number;
  /** Noms du pape et de l'évêque. */
  readonly names: number;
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

/**
 * Texte du fichier, en JSON lisible. Seuls les réglages connus y entrent.
 * @param createdOn Jour civil du téléphone : « 2026-12-25 ».
 */
export function formatBackup<Novena>(content: BackupContent<Novena>, createdOn: string): string {
  const { settings, reminders, novenas } = content;
  const file = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdOn,
    excluded: ['confession'],
    data: { settings: parseSettings(settings), reminders, novenas },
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

/** Réglages du fichier. Un nom que l'app n'aurait pas pu écrire est laissé de côté sous ses deux formes. */
function readSettings(stored: unknown) {
  const settings = parseSettings(stored);
  const popeName = isTypableName(settings.popeName) ? settings.popeName : NO_NAME;
  const bishopName = isTypableName(settings.bishopName) ? settings.bishopName : NO_NAME;
  const names = Number(popeName !== settings.popeName) + Number(bishopName !== settings.bishopName);
  return { settings: { ...settings, popeName, bishopName }, names };
}

const refuse = (reason: BackupRefusal) => ({ kind: 'refused', reason }) as const;

/**
 * Contrôle un fichier choisi par la personne, et en lit le contenu. Le format d'abord, puis la version, puis les trois
 * parties et la liste des rappels, que `formatBackup` écrit toujours : s'il en manque une, le fichier est abîmé et
 * refusé, car la restaurer viderait ce que le téléphone garde.
 * Dans une partie, un réglage faux reprend sa valeur de départ ; un rappel ou une neuvaine de forme inconnue est laissé
 * de côté et compté.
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
    !Array.isArray(data.novenas)
  ) {
    return refuse('not-a-backup');
  }
  const { settings, names } = readSettings(data.settings);
  const reminders = parseReminderSettings(data.reminders);
  const novenas = readNovenas(data.novenas);
  return {
    kind: 'ready',
    createdOn: readDate(file.createdOn),
    content: { settings, reminders: reminders.settings, novenas: novenas.kept },
    leftAside: { reminders: reminders.leftAside, novenas: novenas.leftAside, names },
  };
}
