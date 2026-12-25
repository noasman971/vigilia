// Invitatoire et hymne de Matines (docs/office.md, 5.2), sans base : source de l'antienne, formes du psaume 94, hymne.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { getRuleCatalogueEntry } from '../../../src/explanation/rule-catalogue.ts';
import { selectInvitatory } from '../../../src/office/matins/invitatory.ts';
import { selectMatinsHymn } from '../../../src/office/matins/matins-hymn.ts';
import { createTestMatins, showText, type TestMatins } from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

/** Lignes de l'invitatoire, et règles notées. */
function readInvitatory(input: TestMatins) {
  const context = createTestMatins(input);
  return { lines: showText(selectInvitatory(context)).split('\n'), rules: listRules(context) };
}

/** Antienne, sans sa reprise. */
const readAntiphon = (input: TestMatins) => readInvitatory(input).lines[0];

const FERIA = { file: 'Tempora/Pent06-2', title: 'Feria III ficta' } as const;
const SUNDAY = {
  file: 'Tempora/Pent06-0',
  title: 'Dominica ficta',
  dayOfWeek: 0,
  date: parseCivilDate('2026-07-05'),
} as const;
const WHOLE = [
  'Ant. Invitatio 2, * ficta.',
  'Ant. Invitatio 2, * ficta.',
  'v. Primum initium venite fictum: finis primi.',
  'Ant. Invitatio 2, * ficta.',
  'v. Quartum initium hodie fictum.',
  'Ant.  ficta.',
  '&Gloria',
  'Ant.  ficta.',
  'Ant. Invitatio 2, * ficta.',
];

describe('antienne de l’invitatoire (n. 184)', () => {
  test('au psautier : le jour de la semaine, son étiquette ôtée ; psaume entier, sans signe de coupe', () => {
    expect(readInvitatory({ day: FERIA })).toEqual({
      lines: WHOLE,
      rules: ['matins.invitatory-of-weekday'],
    });
  });

  test('dimanche : de janvier à mars, et depuis les semaines d’octobre, celui d’hiver', () => {
    const readSunday = (date: string, monthWeek: string | null = null) =>
      readAntiphon({ day: { ...SUNDAY, date: parseCivilDate(date), monthWeek } });
    expect(readSunday('2026-07-05')).toBe('Ant. Invitatio 0, * ficta.');
    expect(readSunday('2026-03-01')).toBe('Ant. Invitatio 7, * ficta.');
    expect(readSunday('2026-04-12')).toBe('Ant. Invitatio 0, * ficta.');
    expect(readSunday('2026-09-27', '095-0')).toBe('Ant. Invitatio 0, * ficta.');
    expect(readSunday('2026-10-04', '101-0')).toBe('Ant. Invitatio 7, * ficta.');
    // Le même jour en semaine : la ligne de la férie.
    expect(readAntiphon({ day: { ...FERIA, date: parseCivilDate('2026-01-27') } })).toBe(
      'Ant. Invitatio 2, * ficta.',
    );
  });

  test('le temps passe avant le jour de la semaine ; « allelúja » ajouté au temps pascal (n. 183)', () => {
    const advent = readInvitatory({ day: { file: 'Tempora/Adv1-2', week: 'Adv1' } });
    expect(advent.lines[0]).toBe('Ant. Invitatio Adv, * ficta.');
    expect(advent.rules).toEqual(['matins.invitatory-of-season']);
    const paschal = readInvitatory({ day: { file: 'Tempora/Pasc2-2', week: 'Pasc2' } });
    expect(paschal.lines[0]).toBe('Ant. Invitatio Pasch, * ficta, allelúja.');
    expect(paschal.lines[5]).toBe('Ant.  ficta, allelúja.');
  });

  test('l’office, puis son commun, même « vide », passent avant le temps', () => {
    const week = 'Adv1';
    const headers = [
      ...officeSections(TEST_OFFICE_FILE, { Invit: 'Propria, * ficta.\n' }),
      ...officeSections('Commune/C99', { Invit: 'Communis, * ficta.' }),
    ];
    const commune = { type: 'vide', file: 'Commune/C99' };
    const proper = readInvitatory({ headers, day: { week, commune } });
    expect(proper.lines[0]).toBe('Ant. Propria, * ficta.');
    expect(proper.rules).toEqual(['matins.invitatory-of-office']);
    expect(readAntiphon({ headers, day: { week, commune, file: 'Sancti/07-08' } })).toBe(
      'Ant. Communis, * ficta.',
    );
  });

  test('sources : le psaume, puis l’antienne, ligne à ligne ; au temps pascal, le mot ajouté aussi', () => {
    const readSources = (input: TestMatins) => {
      const found = selectInvitatory(createTestMatins(input));
      if ('kind' in found) throw new Error('Invitatoire absent.');
      return found.sources.map(({ file, section, lines }) => [file, section, lines]);
    };
    const psalm = ['Psalterium/Invitatorium', '__preamble', null];
    const special = 'Psalterium/Special/Matutinum Special';
    expect(readSources({ day: FERIA })).toEqual([psalm, [special, 'Invit', [3, 3]]]);
    expect(readSources({ day: { file: 'Tempora/Pasc2-2', week: 'Pasc2' } })).toEqual([
      psalm,
      [special, 'Invit Pasch', [1, 1]],
      ['Psalterium/Common/Prayers', 'Alleluia', null],
    ]);
    const headers = officeSections(TEST_OFFICE_FILE, { Invit: 'Propria, * ficta.' });
    expect(readSources({ headers })).toEqual([psalm, [TEST_OFFICE_FILE, 'Invit', null]]);
  });

  test('une ligne ou un psaume qui manque : une absence, jamais un texte', () => {
    expect(readInvitatory({ day: { week: 'Quad3', file: 'Tempora/Quad3-2' } }).lines).toEqual([
      '<Invit Quad>',
    ]);
    const headers = officeSections(TEST_OFFICE_FILE, { Invit: 'Propria, * ficta.' });
    expect(readInvitatory({ psalter: [], headers }).lines).toEqual(['<__preamble>']);
  });
});

describe('psaume 94 (n. 182)', () => {
  test('dimanches de la Septuagésime à la Quinquagésime : début arrêté à l’astérisque', () => {
    const { lines, rules } = readInvitatory({ day: SUNDAY, rule: 'Invit2' });
    expect(lines[2]).toBe('v. Primum initium venite fictum:');
    expect(lines[4]).toBe('v. Quartum initium hodie fictum.');
    expect(rules).toContain('matins.invitatory-septuagesima-form');
  });

  test('temps de la Passion : quatrième strophe sans son début, Glória omis, une reprise de moins ; à l’office du temps seul', () => {
    const { lines, rules } = readInvitatory({ day: { file: 'Tempora/Quad5-2', week: 'Quad5' } });
    expect(lines).toEqual([
      'Ant. Invitatio Quad5, * ficta.',
      'Ant. Invitatio Quad5, * ficta.',
      'v. Primum initium venite fictum: finis primi.',
      'Ant. Invitatio Quad5, * ficta.',
      'v. Hodie fictum.',
      'Ant.  ficta.',
      '&Gloria2',
      'Ant. Invitatio Quad5, * ficta.',
    ]);
    expect(rules).toContain('matins.invitatory-passiontide-form');
    expect(readInvitatory({ day: { week: 'Quad5' } }).lines).toContain('&Gloria');
  });

  test('lundi du psautier : début ôté, que l’antienne vient de dire ; ni au Carême, ni à une fête à invitatoire', () => {
    const monday = { file: 'Tempora/Pent06-1', dayOfWeek: 1 } as const;
    const readFirst = (input: TestMatins) => readInvitatory(input).lines[2];
    const cut = 'v. Venite fictum: finis primi.';
    for (const week of ['Pent06', 'Epi3', 'Quadp1'])
      expect(readFirst({ day: { ...monday, week } })).toBe(cut);
    expect(readInvitatory({ day: monday }).rules).toContain('matins.invitatory-monday-form');
    expect(readFirst({ day: { ...monday, week: 'Adv1' } })).toBe(WHOLE[2]);
    expect(readFirst({ day: { ...monday, dayOfWeek: 2 } })).toBe(WHOLE[2]);
    const headers = officeSections(TEST_OFFICE_FILE, { Invit: 'Propria, * ficta.' });
    expect(readFirst({ headers, day: { ...monday, file: TEST_OFFICE_FILE } })).toBe(WHOLE[2]);
  });
});

describe('hymne de Matines (n. 185-189)', () => {
  const readHymn = (input: TestMatins) => {
    const context = createTestMatins(input);
    return { text: showText(selectMatinsHymn(context)), rules: listRules(context) };
  };

  test('au psautier : le jour de la semaine ; le dimanche d’hiver a la sienne', () => {
    expect(readHymn({ day: FERIA })).toEqual({
      text: 'v. Hymnus fictus 2.\nAmen.',
      rules: ['matins.hymn-of-weekday'],
    });
    expect(readHymn({ day: SUNDAY }).text).toBe('v. Hymnus fictus 0.\nAmen.');
    const winter = { ...SUNDAY, date: parseCivilDate('2026-02-08') };
    expect(readHymn({ day: winter }).text).toBe('v. Hymnus hiemis.\nAmen.');
  });

  test('le temps : strophes marquées, astérisque de la doxologie ôté', () => {
    expect(readHymn({ day: { file: 'Tempora/Adv1-2', week: 'Adv1' } })).toEqual({
      text: 'v. Hymnus adventus.\n_\nr. Altera stropha.\n_\nr. Tertia stropha.\nAmen.',
      rules: ['matins.hymn-of-season'],
    });
  });

  test('l’office ou son commun ; aux confesseurs, « méruit suprémos », sauf hymne propre (VAR n. 59)', () => {
    const headers = officeSections('Commune/C5', {
      'Hymnus Matutinum': 'Hymnus communis.',
      'Hymnus1 Matutinum': 'Hymnus meruit.',
    });
    const commune = { type: 'vide', file: 'Commune/C5' };
    expect(readHymn({ headers, day: { commune } })).toEqual({
      text: 'v. Hymnus communis.',
      rules: ['matins.hymn-of-office'],
    });
    expect(readHymn({ headers, day: { commune }, rule: 'vide C5' })).toEqual({
      text: 'v. Hymnus meruit.',
      rules: ['matins.confessor-hymn'],
    });
    const own = [...headers, ...officeSections(TEST_OFFICE_FILE, { 'Hymnus Matutinum': 'Hymnus proprius.' })];
    expect(readHymn({ headers: own, day: { commune }, rule: 'vide C5' })).toEqual({
      text: 'v. Hymnus proprius.',
      rules: ['matins.hymn-of-office'],
    });
  });

  test('la règle des confesseurs parle d’un vers, pas d’une strophe : « tertius versus » (VAR n. 59)', () => {
    const { summary } = getRuleCatalogueEntry('matins.confessor-hymn');
    expect(summary).toContain('le troisième vers est toujours « Méruit suprémos laudis honóres »');
  });

  test('une hymne qui manque : une absence', () => {
    expect(readHymn({ day: { file: 'Tempora/Quad1-2', week: 'Quad1' } }).text).toBe('<Hymnus Quad>');
  });
});
