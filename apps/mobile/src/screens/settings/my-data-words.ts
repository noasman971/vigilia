/** Phrases de « Mes données » : sauvegarde, restauration, effacement. Pur. À valider par le propriétaire. */
import type { BackupRefusal, LeftAsideCount } from '../../backup/backup-file.ts';
import { formatLongDate } from '../../ui/liturgical-words.ts';

export const DATA_TEXTS = {
  local: 'Tout reste sur ce téléphone.',
  create: 'Créer une sauvegarde',
  send: 'Envoyer la sauvegarde à une autre app',
  saved: 'Votre sauvegarde est dans le dossier que vous avez choisi.',
  notSaved:
    'La sauvegarde n’a pas pu être écrite dans ce dossier. Choisissez-en un autre, ou libérez un peu de place.',
  notCreated: 'La sauvegarde n’a pas pu être créée. Libérez un peu de place, puis réessayez.',
  restore: 'Restaurer une sauvegarde',
  restoreTitle: 'Restaurer cette sauvegarde ?',
  restoreAnswer: 'Oui, restaurer',
  restored: 'Votre sauvegarde est restaurée.',
  notRestored: 'La restauration n’a pas abouti : rien n’a changé. Libérez un peu de place, puis réessayez.',
  notOpened: 'Votre téléphone n’a pas pu ouvrir ce fichier. Rien n’a changé.',
  silentReminders:
    'Ce fichier contient des rappels. Cette version de l’app ne les fait pas sonner : elle les garde seulement.',
  erase: 'Effacer mes données',
  eraseAnswer: 'Oui, tout effacer',
  notErased: 'L’effacement n’a pas abouti : rien n’a changé. Réessayez.',
  copyLeft:
    'Vos données sont effacées, sauf la copie temporaire d’une sauvegarde. L’app l’ôtera à sa prochaine ouverture.',
} as const;

const REFUSALS: Readonly<Record<BackupRefusal, string>> = {
  'not-a-backup': 'Ce fichier n’est pas une sauvegarde de Vigilia. Rien n’a changé.',
  'too-large': 'Ce fichier n’est pas une sauvegarde de Vigilia. Rien n’a changé.',
  'newer-version': 'Cette sauvegarde vient d’une version plus récente de l’app. Rien n’a changé.',
};

/** Pourquoi le fichier choisi ne se restaure pas. */
export const describeRefusal = (reason: BackupRefusal): string => REFUSALS[reason];

/** « a, b et c ». */
const joinWords = (words: readonly string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`;

/**
 * Ce qu'une sauvegarde contient et remplace.
 * @param hasReminders Les rappels ne se nomment que s'il y en a : aucun écran n'en propose encore (lot D9).
 */
const nameSavedData = (hasReminders: boolean): string =>
  joinWords([
    'vos réglages',
    'les noms saisis au canon',
    ...(hasReminders ? ['vos rappels'] : []),
    'vos neuvaines',
  ]);

/** Dit avant de créer le fichier : ce qu'il contient, et que rien ne le protège. */
export const describeBackup = (hasReminders: boolean): string =>
  `Une sauvegarde est un fichier à garder où vous voulez. Il contient ${nameSavedData(hasReminders)}. ` +
  'Votre prénom, votre image, vos favoris, vos intentions, vos jours de prière et vos versets n’y sont pas. ' +
  'Ce fichier n’est pas protégé par un mot de passe : gardez-le où vous seul pouvez le lire.';

/** « Sauvegarde du mercredi 23 décembre 2026. » */
export const describeBackupDay = (createdOn: string): string =>
  `Sauvegarde du ${formatLongDate(createdOn).toLowerCase()}.`;

/** Ce que la restauration fait perdre. */
export const describeReplacement = (hasReminders: boolean): string =>
  `Elle remplacera ${nameSavedData(hasReminders)}. Ceux que garde ce téléphone seront perdus.`;

const count = (quantity: number, one: string, several: string): readonly string[] =>
  quantity === 0 ? [] : [`${quantity} ${quantity === 1 ? one : several}`];

/** Ce que l'app n'a pas su lire dans le fichier ; `null` si elle a tout lu. */
export function describeLeftAside({ reminders, novenas, names }: LeftAsideCount): string | null {
  const words = [
    ...count(reminders, 'rappel', 'rappels'),
    ...count(novenas, 'neuvaine', 'neuvaines'),
    ...count(names, 'nom saisi au canon', 'noms saisis au canon'),
  ];
  return words.length === 0 ? null : `Illisible dans ce fichier, et laissé de côté : ${joinWords(words)}.`;
}

/**
 * Tout ce que `clearAll` vide, avec la copie d'une sauvegarde : une donnée de plus dans les préférences se nomme ici et
 * dans `describeErased`.
 */
export const describeErasure = (hasReminders: boolean): string =>
  'Les réglages reviennent à ceux du départ. Votre prénom, votre image, vos favoris, vos intentions, vos jours de ' +
  'prière, vos versets et leurs notes, les noms saisis au canon, ' +
  `${hasReminders ? 'vos rappels, ' : ''}vos neuvaines, votre place dans la messe, dans l’office et dans le ` +
  'chapelet sont oubliés. Les textes restent. Une sauvegarde gardée hors de l’app n’est pas effacée.';

export const describeErased = (hasReminders: boolean): string =>
  'Vos réglages, votre prénom, votre image, vos favoris, vos intentions, vos jours de prière, vos versets, ' +
  `${hasReminders ? 'vos rappels, ' : ''}vos neuvaines et votre place dans la messe, l’office et le chapelet sont effacés.`;
