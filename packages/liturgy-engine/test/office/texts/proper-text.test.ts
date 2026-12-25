// Où une heure cherche un texte (phase 5, lot L4) : propre, commun, communs de suite, sections de repli
// (`getproprium`), puis psautier pour l'antienne et le verset (`getantvers`). Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { findAntiphonOrVersicle } from '../../../src/office/texts/antiphon-and-versicle.ts';
import { describeProperPlace, findProperText } from '../../../src/office/texts/proper-text.ts';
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
    expect(found).toMatchObject({
      text: 'Textus proprius\n',
      origin: 'proper',
      section: 'Capitulum Sexta',
      file: TEST_OFFICE_FILE,
    });
    expect(found?.sources).toMatchObject([{ file: TEST_OFFICE_FILE, provenance: 'proper-of-saints' }]);
  });

  it('propre vidé par ses conditions : la recherche s’y arrête, sans prendre au commun', () => {
    // DO rend « \n », vrai en Perl (vérifié sur des fichiers de remplissage, 24 décembre 2026).
    const own = officeSections(TEST_OFFICE_FILE, { 'Capitulum Sexta': '(ad Vespera)\nTextus proprius' });
    const found = findProperText(openWithCommon([...own, ...common]), 'Capitulum Sexta', ALL);
    expect(found).toMatchObject({ text: '', origin: 'proper', section: 'Capitulum Sexta' });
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
    const common = findProperText(texts, 'Oratio', ALL);
    expect(common?.text).toBe('Textus Fictum alius\n');
    expect(common?.sources).toMatchObject([
      { file: 'Commune/C4', section: 'Oratio' },
      { file: TEST_OFFICE_FILE, section: 'Name' },
    ]);
    const proper = findProperText(texts, 'Oratio 1', ALL);
    expect(proper?.text).toBe('Textus N.\n');
    expect(proper?.sources).toMatchObject([{ file: TEST_OFFICE_FILE, section: 'Oratio 1' }]);
  });

  it('septième répons d’un commun de martyrs : celui de `readCommuneText`', () => {
    const headers = [
      ...officeSections('Commune/C2p', { Responsory7: 'R. Primum', Responsory7c: 'R. Alterum' }),
      ...officeSections('Tempora/Pasc2-2', { Responsory1: 'R. Primum' }),
    ];
    const texts = createTestOfficeTexts(headers, {
      commune: { type: 'ex', file: 'Commune/C2p' },
      scriptureFile: 'Tempora/Pasc2-2',
    });
    expect(findProperText(texts, 'Responsory7', ALL)?.text).toBe('R. Alterum\n');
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
      file: 'Commune/C4',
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
    expect(findProperText(openWithCommon(emptied), 'Versum Nona', ALL)).toMatchObject({
      text: '',
      origin: 'common',
      section: 'Versum Nona',
    });
  });

  it('section de repli vidée par ses conditions : la recherche s’y arrête, sans passer au psautier', () => {
    // DO rend « \n » (vérifié sur des fichiers de remplissage, 25 décembre 2026).
    const texts = openWithCommon(
      officeSections('Commune/C4', { 'Nocturn 3 Versum': '(ad Vespera)\nTextus' }),
    );
    expect(findProperText(texts, 'Versum Sexta', ALL)).toMatchObject({
      text: '',
      origin: 'common',
      section: 'Nocturn 3 Versum',
    });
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

    it.each([
      [5, 'Textus ultimus\n'],
      [6, null],
    ])('%i communs de suite → %j', (length, expected) => {
      const headers = Array.from({ length }, (_, index) =>
        officeSections(`Sancti/02-0${index + 1}`, {
          Rank: `Titulus;;Duplex;;3;;ex Sancti/02-0${index + 2}`,
          ...(index === length - 1 ? { Oratio: 'Textus ultimus' } : {}),
        }),
      ).flat();
      const texts = openWithCommon(headers, 'ex', 'Sancti/02-01');
      expect(findProperText(texts, 'Oratio', ALL)?.text ?? null).toBe(expected);
    });

    it('un vrai commun ne renvoie pas à un autre', () => {
      const headers = [
        ...officeSections('Commune/C4', { Rank: ';;;;;;ex C5' }),
        ...officeSections('Commune/C5', { Oratio: 'Textus alius' }),
      ];
      expect(findProperText(openWithCommon(headers), 'Oratio', ALL)).toBeNull();
    });

    it('puis un autre encore, cinq fois au plus', () => {
      const next = officeSections('Sancti/01-07', { Oratio: 'Textus tertius' });
      const found = findProperText(chain('Titulus;;Duplex;;3;;ex Sancti/01-07', next), 'Oratio', ALL);
      expect(found).toMatchObject({ text: 'Textus tertius\n', origin: 'common', file: 'Sancti/01-07' });
      expect(findProperText(chain('Titulus;;Duplex;;3;;ex Sancti/01-06'), 'Oratio', ALL)).toBeNull();
    });
  });
});

describe('describeProperPlace : d’où vient un texte, dit dans l’explication', () => {
  it.each([
    [{ origin: 'proper', file: 'Tempora/Pasc0-1' }, 'de l’office'],
    [{ origin: 'common', file: 'Commune/C4a' }, 'du commun (Commune/C4a)'],
    // DO nomme « commun » tout office cité ; une fête n'en est pas un (CR n. 177).
    [{ origin: 'common', file: 'Tempora/Pasc0-0' }, 'de Tempora/Pasc0-0, que l’office de ce jour reprend'],
    [{ origin: 'common', file: 'Sancti/12-25' }, 'de Sancti/12-25, que l’office de ce jour reprend'],
  ] as const)('%o → « %s »', (place, expected) => {
    expect(describeProperPlace(place)).toBe(expected);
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

  it('dit où il l’a trouvé : propre, commun, ou nulle part ailleurs qu’au psautier', () => {
    const place = (headers: readonly TestHeader[]) => {
      const found = findAntiphonOrVersicle(openWithCommon([...headers, ...psalter]), 'Ant', 2);
      return 'text' in found ? found.place : 'absence';
    };
    const common = officeSections('Commune/C4', { 'Ant 2': 'Textus communis' });
    const own = officeSections(TEST_OFFICE_FILE, { 'Ant 2': 'Textus proprius' });
    expect(place([...common, ...own])).toMatchObject({ origin: 'proper', file: TEST_OFFICE_FILE });
    expect(place(common)).toMatchObject({ origin: 'common', file: 'Commune/C4' });
    expect(place([])).toBeNull();
  });

  it('psautier : le côté 1 avant le 3, le 3 avant le 2', () => {
    const find = (sides: readonly number[], side: 1 | 2 | 3) => {
      const sections = Object.fromEntries(sides.map((value) => [`Feria Ant ${value}`, `Textus ${value}`]));
      const headers = officeSections('Psalterium/Special/Major Special', sections);
      return text(findAntiphonOrVersicle(createTestOfficeTexts(headers), 'Ant', side));
    };
    expect(find([1, 3], 2)).toBe('Textus 1\n');
    expect(find([2, 3], 1)).toBe('Textus 3\n');
    expect(find([2], 1)).toBe('Textus 2\n');
  });

  it('psautier : une section que ses conditions vident arrête la recherche, comme dans DO', () => {
    const headers = officeSections('Psalterium/Special/Major Special', {
      'Feria Ant 2': '(ad Vespera)\nTextus',
      'Feria Ant 1': 'Alius',
    });
    expect(text(findAntiphonOrVersicle(createTestOfficeTexts(headers), 'Ant', 2))).toBe('');
  });

  it('propre vidé par ses conditions : ni l’autre côté, ni le psautier', () => {
    const own = officeSections(TEST_OFFICE_FILE, { 'Ant 3': '(ad Vespera)\nTextus', 'Ant 1': 'Alius' });
    const texts = createTestOfficeTexts([...own, ...psalter, ...prayers], { week: 'Pasc2' });
    expect(text(findAntiphonOrVersicle(texts, 'Ant', 3))).toBe('');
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
