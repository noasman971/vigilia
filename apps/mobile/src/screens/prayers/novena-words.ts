/**
 * Phrases des neuvaines, toutes ici : un test lit la liste entière et refuse tout mot de reproche ou de félicitation.
 * Pur. À valider par le propriétaire.
 */
import type { NovenaProgress } from '../../devotions/novena.ts';
import { formatLongDate } from '../../ui/liturgical-words.ts';

export const NOVENA_TEXTS = {
  title: 'Neuvaine',
  newTitle: 'Nouvelle neuvaine',
  chooseFeast: 'Choisissez une fête à venir. Pour un autre jour, ouvrez-le dans le calendrier.',
  withoutFeast: 'Sans fête',
  loading: 'Calcul des fêtes…',
  moreFeasts: 'Fêtes suivantes',
  changeFeast: 'Choisir une autre fête',
  end: 'Le neuvième jour est la veille de la fête. Vous pouvez changer le premier.',
  firstDay: 'Premier jour',
  begin: 'Commencer',
  prayers: 'Prières de chaque jour',
  choosePrayers: 'Choisir les prières',
  noPrayer: 'Aucune prière choisie. Priez avec votre livre, ou choisissez-en ici.',
  change: 'Changer de jour ou de prières',
  reminder: 'Rappel de chaque jour',
  reminderOver: 'Plus aucun rappel à venir : c’est le neuvième jour.',
  day: 'Aujourd’hui',
  beginToday: 'Commencer aujourd’hui',
  stop: 'Arrêter cette neuvaine',
  stopQuestion: 'La neuvaine sera effacée de ce téléphone.',
  stopAnswer: 'Oui, l’arrêter',
  full: 'Trois neuvaines sont déjà gardées. Pour en commencer une autre, arrêtez-en une.',
  beforeThisDay: 'Neuvaine avant ce jour',
  notSaved: 'Votre téléphone n’a rien enregistré : rien n’a changé. Libérez un peu de place, puis réessayez.',
} as const;

const DAY_NAMES = [
  'Premier jour',
  'Deuxième jour',
  'Troisième jour',
  'Quatrième jour',
  'Cinquième jour',
  'Sixième jour',
  'Septième jour',
  'Huitième jour',
  'Neuvième jour',
] as const;

/** « Troisième jour ». */
export const nameNovenaDay = (day: number): string => DAY_NAMES[day - 1] ?? '';

const lowerFirst = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

/** « dimanche 29 novembre » ; l'année seulement si ce n'est pas celle d'aujourd'hui. */
export const writeNovenaDate = (date: string, today: string): string =>
  lowerFirst(formatLongDate(date, date.slice(0, 4) !== today.slice(0, 4)));

/** « Du dimanche 29 novembre au lundi 7 décembre. » */
export const writeNovenaDates = (firstDay: string, lastDay: string, today: string): string =>
  `Du ${writeNovenaDate(firstDay, today)} au ${writeNovenaDate(lastDay, today)}.`;

/** Où l'on en est : « Troisième jour », « Commence le dimanche 29 novembre ». */
export function describeNovenaProgress(progress: NovenaProgress, firstDay: string, today: string): string {
  if (progress.kind === 'day') return nameNovenaDay(progress.day);
  return progress.kind === 'notBegun' ? `Commence le ${writeNovenaDate(firstDay, today)}` : 'Neuvaine finie';
}

/** « Un rappel par jour, jusqu'au mercredi 30 décembre. » */
export const describeNovenaReminder = (lastDay: string, today: string): string =>
  `Un rappel par jour, jusqu’au ${writeNovenaDate(lastDay, today)}.`;

/** Fête à moins de neuf jours : la neuvaine s'ouvre à son jour du moment, et l'écran le dit. */
export const describeNearFeast = (day: number): string =>
  `Cette fête est proche : la neuvaine s’ouvre aujourd’hui, à son ${lowerFirst(nameNovenaDay(day))}.`;
