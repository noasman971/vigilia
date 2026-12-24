// Où une heure cherche un texte (phase 5, lot L4) : propre, commun, communs de suite, sections de repli
// (`getproprium`), puis psautier pour l'antienne et le verset (`getantvers`). Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { findAntiphonOrVersicle } from '../../../src/office/texts/antiphon-and-versicle.ts';
import { findProperText } from '../../../src/office/texts/proper-text.ts';
import type { TestHeader } from '../../support/calendar-data.ts';
import { createTestOfficeTexts, officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const ALL = { followsVide: true } as const;
const ONLY_EX = { followsVide: false } as const;

/** Textes d'une fête dont le commun est donné. */
function openWithCommon(headers: readonly TestHeader[], type = 'ex', file = 'Commune/C4') {
  return createTestOfficeTexts(headers, { commune: { type, file } });
}

describe('findProperText (getproprium)', () => {
  const common = officeSections('Commune/C4', { 'Capitulum Sexta': 'Textus communis' });

  it('le propre passe avant le commun', () => {
    const own = officeSections(TEST_OFFICE_FILE, { 'Capitulum Sexta': 'Textus proprius' });
    const found = findProperText(openWithCommon([...own, ...common]), 'Capitulum Sexta', ALL);
    expect(found).toMatchObject({ text: 'Textus proprius\n', origin: 'proper', section: 'Capitulum Sexta' });
    expect(found?.sources).toMatchObject([{ file: TEST_OFFICE_FILE, provenance: 'proper-of-saints' }]);
  });

  it('propre vidé par ses conditions : le commun', () => {
    const own = officeSections(TEST_OFFICE_FILE, { 'Capitulum Sexta': '(ad Vespera)\nTextus proprius' });
    const found = findProperText(openWithCommon([...own, ...common]), 'Capitulum Sexta', ALL);
    expect(found).toMatchObject({ text: 'Textus communis\n', origin: 'common' });
  });

  it('« ex » toujours, « vide » si la partie l’admet, sans commun jamais', () => {
    const find = (type: string, options: typeof ALL | typeof ONLY_EX) =>
      findProperText(openWithCommon(common, type), 'Capitulum Sexta', options)?.text ?? null;
    expect(find('ex', ONLY_EX)).toBe('Textus communis\n');
    expect(find('vide', ONLY_EX)).toBeNull();
    expect(find('vide', ALL)).toBe('Textus communis\n');
    expect(findProperText(createTestOfficeTexts(common), 'Capitulum Sexta', ALL)).toBeNull();
    expect(findProperText(openWithCommon(common), 'Capitulum Nona', ALL)).toBeNull();
  });

  it('« N. » : remplacé dans le commun, gardé dans le propre', () => {
    const name = officeSections(TEST_OFFICE_FILE, { Name: 'Fictum', 'Oratio 1': 'Textus N.' });
    const texts = openWithCommon([...name, ...officeSections('Commune/C4', { Oratio: 'Textus N. alius' })]);
    expect(findProperText(texts, 'Oratio', ALL)?.text).toBe('Textus Fictum alius\n');
    expect(findProperText(texts, 'Oratio 1', ALL)?.text).toBe('Textus N.\n');
  });

  it.each([
    ['Versum Tertia', 'Nocturn 2 Versum'],
    ['Versum Sexta', 'Nocturn 3 Versum'],
    ['Versum Nona', 'Versum 2'],
    ['Nocturn 1 Versum', 'Versum 1'],
  ])('vrai commun sans [%s] : [%s]', (section, substitute) => {
    const texts = openWithCommon(officeSections('Commune/C4', { [substitute]: 'Textus alius' }));
    expect(findProperText(texts, section, ALL)).toMatchObject({
      text: 'Textus alius\n',
      section: substitute,
    });
  });

  it('section de repli : pas dans un autre office, ni avant la section elle-même', () => {
    const other = officeSections('Sancti/01-06', { 'Versum 2': 'Textus alius' });
    expect(findProperText(openWithCommon(other, 'ex', 'Sancti/01-06'), 'Versum Nona', ALL)).toBeNull();
    const both = officeSections('Commune/C4', { 'Versum 2': 'Textus alius', 'Versum Nona': 'Textus suus' });
    expect(findProperText(openWithCommon(both), 'Versum Nona', ALL)?.text).toBe('Textus suus\n');
    const emptied = officeSections('Commune/C4', {
      'Versum 2': 'Textus',
      'Versum Nona': '(ad Vespera)\nAlius',
    });
    expect(findProperText(openWithCommon(emptied), 'Versum Nona', ALL)).toBeNull();
  });

  describe('autre office pris pour commun', () => {
    const chain = (rank: string, extra: readonly TestHeader[] = []) =>
      openWithCommon(
        [
          ...officeSections('Sancti/01-06', { Rank: rank }),
          ...officeSections('Commune/C4', { Oratio: 'Textus communis' }),
          ...extra,
        ],
        'ex',
        'Sancti/01-06',
      );

    it.each([
      ['Titulus;;Duplex;;3;;ex C4', ONLY_EX, 'Textus communis\n'],
      ['Titulus;;Duplex;;3;;vide C4', ALL, 'Textus communis\n'],
      ['Titulus;;Duplex;;3;;vide C4', ONLY_EX, null],
      ['Titulus;;Duplex;;3', ALL, null],
    ])('« %s », %o → %j', (rank, options, expected) => {
      expect(findProperText(chain(rank), 'Oratio', options)?.text ?? null).toBe(expected);
    });

    it('puis un autre encore, cinq fois au plus', () => {
      const next = officeSections('Sancti/01-07', { Oratio: 'Textus tertius' });
      const found = findProperText(chain('Titulus;;Duplex;;3;;ex Sancti/01-07', next), 'Oratio', ALL);
      expect(found?.text).toBe('Textus tertius\n');
      expect(findProperText(chain('Titulus;;Duplex;;3;;ex Sancti/01-06'), 'Oratio', ALL)).toBeNull();
    });
  });
});

describe('findAntiphonOrVersicle (getantvers)', () => {
  const psalter = officeSections('Psalterium/Special/Major Special', {
    'Feria Ant 1': 'Textus psalterii primus',
    'Feria Ant 2': 'Textus psalterii alter',
    'Feria Versum 3': 'V. Textus\nR. Alius',
    'Pasch Ant 2': 'Textus paschalis.',
  });
  const prayers = officeSections('Psalterium/Common/Prayers', { Alleluia: 'v. Allelúja.' });
  const text = (found: ReturnType<typeof findAntiphonOrVersicle>) => ('text' in found ? found.text : found);

  it.each([
    [2, { 'Ant 2': 'Textus' }, 'Textus\n'],
    [3, { 'Ant 1': 'Textus' }, 'Textus\n'],
    [2, { 'Ant 1': 'Textus' }, 'Textus psalterii alter\n'],
    [1, { 'Ant 3': 'Textus' }, 'Textus psalterii primus\n'],
    [3, {}, 'Textus psalterii primus\n'],
  ] as const)('côté %i, propre %o → %j', (side, sections, expected) => {
    const texts = createTestOfficeTexts([...officeSections(TEST_OFFICE_FILE, sections), ...psalter]);
    expect(text(findAntiphonOrVersicle(texts, 'Ant', side))).toBe(expected);
  });

  it('commun « vide » compris ; psautier : côté demandé, puis 1, 3, 2', () => {
    const common = officeSections('Commune/C4', { 'Ant 2': 'Textus communis' });
    const texts = openWithCommon([...common, ...psalter], 'vide');
    expect(text(findAntiphonOrVersicle(texts, 'Ant', 2))).toBe('Textus communis\n');
    expect(text(findAntiphonOrVersicle(texts, 'Versum', 2))).toBe('V. Textus\nR. Alius\n');
  });

  it('temps pascal : nom du temps et alléluia', () => {
    const texts = createTestOfficeTexts([...psalter, ...prayers], { week: 'Pasc2' });
    expect(text(findAntiphonOrVersicle(texts, 'Ant', 2))).toBe('Textus paschalis, allelúja.');
    const own = officeSections(TEST_OFFICE_FILE, { 'Versum 2': 'V. Textus.\nR. Alius.' });
    const proper = createTestOfficeTexts([...own, ...prayers], { week: 'Pasc2' });
    expect(text(findAntiphonOrVersicle(proper, 'Versum', 2))).toBe(
      'V. Textus, allelúja.\nR. Alius, allelúja.',
    );
  });

  it('rien trouvé : une absence, qui dit la section attendue', () => {
    expect(findAntiphonOrVersicle(createTestOfficeTexts([]), 'Versum', 3)).toEqual({
      kind: 'absence',
      file: 'Psalterium/Special/Major Special',
      section: 'Feria Versum 3',
    });
  });
});
