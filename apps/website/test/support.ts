/** Jours et contenu d'exemple : titres de remplissage, aucun texte liturgique. */
import type { CalendarDay } from '../src/content/calendar-day.ts';
import type { SiteContent, SiteMass, SiteState } from '../src/content/site-content.ts';

export const makeDay = (date: string, change: Partial<CalendarDay> = {}): CalendarDay => ({
  date,
  title: 'Titulus exempli',
  classNumber: 1,
  color: 'white',
  massCount: 1,
  ...change,
});

/** Site sans fichier de contenu : ce que donne le dépôt public. */
export const makeContent = (change: Partial<SiteContent> = {}): SiteContent => ({
  base: '/',
  pages: [
    'accueil',
    'messe',
    'calendrier',
    'application',
    'dons',
    'confidentialite',
    'credits',
    'mentions-legales',
  ],
  days: [makeDay('2026-12-31'), makeDay('2027-01-01'), makeDay('2027-01-02', { color: 'red' })],
  files: [],
  titles: {},
  verses: {},
  saints: {},
  gospels: {},
  prayers: { groupes: [], textes: {} },
  rosaries: [],
  ...change,
});

export const makeState = (change: Partial<SiteState> = {}): SiteState => ({
  today: '2027-01-01',
  day: '2027-01-01',
  massId: '',
  language: 'both',
  fontSize: 20,
  screen: 0,
  month: '2027-01',
  ...change,
});

export const makeMass = (change: Partial<SiteMass> = {}): SiteMass => ({
  id: '2027-01-01',
  label: null,
  choice: null,
  title: 'Titulus exempli',
  sections: [
    [
      'Introitus',
      [
        ['ref', 'Ps 0:0'],
        ['t', 'Textus exempli.'],
      ],
    ],
    ['Oratio', [['v', 'Versus.']]],
  ],
  french: {},
  ...change,
});
