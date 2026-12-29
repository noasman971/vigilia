// Calcul à la construction : données en mémoire, titres de remplissage, jamais la base publique.
import { createMemoryCalendarData, createMemoryTextLookup, type MemoryText } from '@vigilia/content-reader';
import {
  computeLiturgicalDay,
  createCivilDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
} from '@vigilia/liturgy-engine';
import { describe, expect, it } from 'vitest';
import { computeCalendar, listSiteDates, toCalendarDay } from '../src/build/compute-calendar.ts';
import { computeMasses } from '../src/build/compute-masses.ts';
import { listPages, readDatabase } from '../src/build/read-site.ts';
import { MISSAL_FILE } from '../src/views/missal.ts';
import { makeContent } from './support.ts';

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
        title: 'Titulus exempli',
        classNumber: 3,
        color: 'white',
        massCount: 1,
      },
    ]);
  });

  it('refusent un jour que le moteur ne décrit pas entièrement', () => {
    expect(() => toCalendarDay({ ...EXAMPLE_DAY, color: null }, 1)).toThrow(/absent le 2026-07-07/);
  });
});

describe('messes du site', () => {
  it('portent la date, le titre du moteur et les traductions qui existent', () => {
    const translations = new Map([
      ['2026-07-07', { id: '2026-07-07', about: 'Titre d’essai', francais: { Lectio: ['Réf', 'Texte'] } }],
    ] as const);
    const texts = createMemoryTextLookup(
      ['Oremus', 'Gloria tibi', 'Laus tibi', 'Dominus vobiscum', 'Per Dominum'].map((section) => ({
        domain: 'missa',
        file: 'Ordo/Prayers',
        section,
        text: 'v. Textus.',
      })),
    );
    const [mass] = computeMasses(EXAMPLE_DATE, DATA, texts, translations);
    expect(mass).toMatchObject({ id: '2026-07-07', label: 'Titre d’essai' });
    expect(mass?.french).toEqual({ Lectio: ['Réf', 'Texte'] });
    expect(computeMasses(EXAMPLE_DATE, DATA, texts)[0]).toMatchObject({ label: null, french: {} });
  });
});

describe('pages du site', () => {
  it('n’existent que si leur contenu est là', () => {
    const empty = listPages(makeContent(), []);
    expect(empty).not.toContain('missel');
    expect(empty).not.toContain('prieres');
    const prayers = { groupes: [], textes: { essai: ['Titre', null, 'Texte'] } } as const;
    const full = listPages(makeContent({ prayers }), [MISSAL_FILE]);
    expect(full).toEqual(expect.arrayContaining(['missel', 'prieres']));
  });
});

describe('base publique absente', () => {
  it('donne la commande à lancer', () => {
    expect(() => readDatabase('dossier-absent/public.sqlite', () => null)).toThrow(/npm run contenu/);
  });
});
