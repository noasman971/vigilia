/** Mots de la lectio du jour, et ce qui passe au cahier à la fin. Pur. */
import type { DayMeditation } from '@vigilia/content-schema';
import type { DayLectio, NotebookNote } from '../../companion/diary.ts';
import { formatLongDate } from '../../ui/liturgical-words.ts';
import { writeNoteDate } from '../confession/note-date.ts';
import type { LectioOfDay } from './lectio-of-day.ts';

/** Les cinq temps, et ce qu'on y fait. */
export const DAY_STEPS = [
  { title: 'Lire', text: 'L’évangile du jour, lentement.' },
  { title: 'Méditer', text: 'Trois réflexions, avec un Père de l’Église.' },
  { title: 'Prier', text: 'Un dialogue avec le Christ.' },
  { title: 'Contempler', text: 'Quelques minutes de silence.' },
  { title: 'Agir', text: 'Une résolution pour la journée.' },
] as const;
export const DAY_STEP_NAMES = DAY_STEPS.map(({ title }) => title);

export const PRESENTATION =
  'Prier avec l’évangile de la messe du jour, celui du missel de 1962. On lit, on écoute, on répond.';

/** Un jour sans méditation. Sans évangile à part (Vendredi et Samedi saints), aucune n'est promise. */
export const writeNoMeditation = (reference: string | null): string =>
  reference === null
    ? 'Pas de méditation pour ce jour.'
    : 'La méditation de ce jour n’est pas encore écrite.';

/** Titre d'un jour qui n'a pas encore de méditation. */
export const DAY_GOSPEL = 'L’évangile du jour';

/** « D'où viennent ces textes ». */
export const SOURCES = [
  'L’évangile est celui de la messe du jour, dans le missel de 1962. Le français est de la Bible Fillion.',
  'L’oraison du début est celle de la messe, dans la traduction d’un missel de 1882. Les fêtes plus récentes la gardent en latin.',
  'Les paroles des Pères viennent de la Chaîne d’or de saint Thomas d’Aquin, traduite par l’abbé Péronne en 1868.',
  'Les réflexions, les dialogues et les résolutions sont écrits pour Vigilia. Un prêtre doit encore les relire.',
] as const;

/** Un passage que la Chaîne d'or laisse sans nom d'auteur n'en reçoit pas. */
export const nameFather = (name: string | null): string => name ?? 'La Chaîne d’or';

/** Qui a écrit la méditation, et si un prêtre l'a relue. */
export const writeReview = ({ review }: DayMeditation): string =>
  review === null
    ? 'Méditation écrite pour Vigilia, à faire relire par un prêtre.'
    : `Méditation écrite pour Vigilia, relue par ${review.by}.`;

/** Mot du bandeau de l'accueil et de la tuile de Découvrir. */
export const writeSummary = ({ meditation }: LectioOfDay): string =>
  meditation === null ? 'Prier avec l’évangile du jour' : meditation.title;

/** « Lectio divina, mercredi 30 décembre ». */
export const writePill = (date: string): string =>
  `Lectio divina, ${formatLongDate(date, false).toLowerCase()}`;

type FinishedLectio = {
  readonly meditation: DayMeditation;
  readonly reference: string;
  readonly written: Pick<DayLectio, 'note' | 'resolution'>;
  /** Jour où l'on prie : celui du cahier. */
  readonly today: string;
  /** Tiré une fois : le changement peut se rejouer sur le coffre, et une note ne s'y écrit pas deux fois. */
  readonly now: number;
};

/** Ce qui passe au cahier : la note, si la personne en a écrit une, et sa résolution, ou celle qui est proposée. */
export function listNotes(finished: FinishedLectio): readonly Omit<NotebookNote, 'isDone'>[] {
  const { meditation, reference, written, today, now } = finished;
  const date = writeNoteDate(today);
  const note = written.note.trim();
  const own = written.resolution.trim();
  return [
    ...(note === ''
      ? []
      : [
          {
            id: `n${now}`,
            kind: 'Note' as const,
            date,
            text: `${meditation.title} (${reference}) : ${note}`,
          },
        ]),
    { id: `n${now + 1}`, kind: 'Résolution' as const, date, text: own === '' ? meditation.resolution : own },
  ];
}
