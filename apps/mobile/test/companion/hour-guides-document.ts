// Document « office/hours » de fantaisie : la vraie forme, des mots inventés. Le dépôt est public.
import type { HourGuide, HourGuides } from '@vigilia/content-schema';
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';

const invent = (hour: OfficeHour): HourGuide => ({
  hook: `Accroche inventée ${hour}.`,
  when: [`Moment inventé ${hour}.`],
  why: [`Raison inventée ${hour}.`, 'Seconde raison inventée.'],
  prayed: [`Prière inventée ${hour}`, 'Hymne inventée'],
  father: { name: 'Père inventé', text: `Parole inventée ${hour}.` },
  verses: [
    { book: 'ps', chapter: 5, verse: 1 },
    { book: 'mt', chapter: 20, verse: 1 },
  ],
});

export const createHourGuides = (): HourGuides => ({
  general: { paragraphs: ['Page générale inventée.'], verses: [{ book: 'ps', chapter: 118, verse: 1 }] },
  hours: Object.fromEntries(OFFICE_HOURS.map((hour) => [hour, invent(hour)])) as HourGuides['hours'],
  sources: { text: 'Mention inventée de ces textes.', father: 'Source inventée de la parole.' },
});
