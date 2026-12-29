// Calcul à la construction : données en mémoire, titres de remplissage, jamais la base publique.
import { createMemoryCalendarData, type MemoryText } from '@vigilia/content-reader';
import {
  computeLiturgicalDay,
  createCivilDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  type AppliedDecision,
  type LiturgicalDay,
} from '@vigilia/liturgy-engine';
import { describe, expect, it } from 'vitest';
import { computeCalendar, listSiteDates, toCalendarDay } from '../src/build/compute-calendar.ts';
import { readSiteData } from '../src/build/read-calendar.ts';

const horas = (file: string, section: string, text: string): MemoryText => ({
  domain: 'horas',
  file,
  section,
  text,
});
/** Libellés de classe, dans l'ordre des rangs de la base. */
const CLASS_LABELS = ['Feria', 'IV. classis', ...Array<string>(3).fill('III. classis')];
/** 7 juillet 2026, mardi : une férie, et un saint de IIIe classe. */
const DATA = createMemoryCalendarData({
  fixedEntries: [
    {
      monthDay: '07-07',
      position: 0,
      file: 'Sancti/07-07',
      title: 'Titulus',
      rank: '3',
      sourceId: 'exemple',
    },
  ],
  texts: [
    horas('Psalterium/Comment', 'Festa', CLASS_LABELS.join('\n')),
    horas('Tempora/Pent06-2', 'Rank', 'Feria;;Feria;;1'),
    horas('Sancti/07-07', 'Rank', 'Titulus exempli;;Duplex;;3;;vide C4'),
  ],
});
const EXAMPLE_DATE = createCivilDate(2026, 7, 7);
const EXAMPLE_DAY = computeLiturgicalDay(EXAMPLE_DATE, DATA, DEFAULT_ENGINE_SETTINGS);

describe('jours du site', () => {
  it('vont du premier jour du mois de la construction à la fin de l’année suivante', () => {
    const dates = listSiteDates(2026, 12).map(formatCivilDate);
    expect(dates).toHaveLength(31 + 365);
    expect([dates[0], dates[31], dates.at(-1)]).toEqual(['2026-12-01', '2027-01-01', '2027-12-31']);
    expect(listSiteDates(2027, 1)).toHaveLength(365 + 366);
  });

  it('reprennent le titre, la classe et la couleur du moteur', () => {
    expect(computeCalendar([EXAMPLE_DATE], DATA)).toEqual([
      {
        date: '2026-07-07',
        weekday: 2,
        title: 'Titulus exempli',
        classNumber: 3,
        color: 'white',
        permittedColor: null,
        hasOpenRubrics: false,
      },
    ]);
  });

  it('refusent un jour que le moteur ne décrit pas entièrement', () => {
    expect(() => toCalendarDay({ ...EXAMPLE_DAY, color: null })).toThrow(/absent le 2026-07-07/);
  });

  it('ne signalent une question de rubriques que si ses lectures diffèrent ce jour-là', () => {
    const withDecision = (optionsDisagree: boolean): LiturgicalDay => {
      const applied = { decisionId: 'sacredHeartColor', optionsDisagree } as AppliedDecision;
      return { ...EXAMPLE_DAY, explanation: { steps: [], decisions: [applied] } };
    };
    expect(toCalendarDay(withDecision(true)).hasOpenRubrics).toBe(true);
    expect(toCalendarDay(withDecision(false)).hasOpenRubrics).toBe(false);
  });
});

describe('base publique absente', () => {
  it('donne la commande à lancer', () => {
    expect(() => readSiteData('dossier-absent/public.sqlite')).toThrow(/npm run contenu/);
  });
});
