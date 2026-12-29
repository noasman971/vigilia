/** Jour et messes factices, pour ce qui entoure le texte : la tête de la page, le choix d'une messe. */
import type { DayView, MassSummary } from '../../../src/liturgy/day-view.ts';
import { describeMassHeading, type MassHeading } from '../../../src/screens/mass/mass-heading.ts';

export const massSummary = (options: Partial<MassSummary> = {}): MassSummary => ({
  massNumber: 1,
  title: 'Titulus',
  choice: null,
  classNumber: 2,
  color: { color: 'violet', allowedColor: null, parts: [] },
  isFullText: false,
  commemorationTitles: [],
  untitledCommemorationCount: 0,
  ...options,
});

export const dayView = (masses: readonly MassSummary[], options: Partial<DayView> = {}): DayView => ({
  date: '2026-12-23',
  dayOfWeek: 3,
  period: 'advent',
  isPeriodStart: false,
  title: 'Titulus',
  classNumber: 2,
  color: { color: 'violet', allowedColor: null, parts: [] },
  commemorationTitles: [],
  untitledCommemorationCount: 0,
  masses,
  shownMassNumber: 1,
  isFeast: false,
  isVerifiedYear: true,
  ...options,
});

export const massHeading = (options: Partial<MassHeading> = {}): MassHeading => ({
  ...describeMassHeading(dayView([massSummary()]), massSummary(), null),
  ...options,
});
