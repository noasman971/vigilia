// Martyrologe de Prime (docs/office.md, section 9), sans base : jour annoncé, lune, annonces, mise en lignes.
import { describe, expect, test } from 'vitest';
import { getRuleCatalogueEntry } from '../../../src/explanation/rule-catalogue.ts';
import type { ScriptItem } from '../../../src/office/minor-hours/script-parts.ts';
import { describeMoon, readMartyrology } from '../../../src/office/prime/martyrology.ts';
import type { TestHeader } from '../../support/calendar-data.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestPrime, listRules, type TestPrime } from '../../support/prime.ts';

const readItem = (item: ScriptItem) =>
  item.kind === 'script' ? item.text : `<${item.file} [${item.section}]>`;
const readLines = (input: TestPrime) => readMartyrology(createTestPrime(input)).map(readItem);

/** Un jour du martyrologe. */
const day = (key: string, entries: string | null, title = `Titulus ${key}`): readonly TestHeader[] =>
  officeSections(`Martyrologium/${key}`, {
    Titulus: title,
    ...(entries === null ? {} : { Martyrologium: entries }),
  });
const CONCLUSION = officeSections('Psalterium/Common/Prayers', {
  Conclmart: 'V. Finis fictus.\n$Deo gratias',
});
const movable = (sections: Readonly<Record<string, string>>) =>
  officeSections('Martyrologium/Mobile', sections);

/** Ligne de la date, telle que la lune du jour la termine. */
const heading = (key: string, year: number, month: number, dayOfMonth: number) =>
  `v. Titulus ${key} ${describeMoon({ year, month, day: dayOfMonth })}\n`;

/** Les trente jours de la lune, écrits à la main d'après DO (`_luna`) ; `test:oracle` les confronte à son Perl. */
const MOON_DAY_NAMES = [
  ...['prima', 'secúnda', 'tértia', 'quarta', 'quinta'],
  ...['sexta', 'séptima', 'octáva', 'nona', 'décima'],
  ...['undécima', 'duodécima', 'tértia décima', 'quarta décima', 'quinta décima'],
  ...['sexta décima', 'décima séptima', 'duodevicésima', 'undevicésima', 'vicésima'],
  ...['vicésima prima', 'vicésima secúnda', 'vicésima tértia', 'vicésima quarta', 'vicésima quinta'],
  ...['vicésima sexta', 'vicésima séptima', 'vicésima octáva', 'vicésima nona', 'tricésima'],
];

describe('lune et année', () => {
  test('« Luna … Anno Dómini … » : le nom du jour de la lune, l’année du jour annoncé', () => {
    expect(describeMoon({ year: 2026, month: 1, day: 6 })).toBe('Luna décima séptima. Anno Dómini 2026');
    // Lunaison de 30 jours, du 18 février au 19 mars 2026 : un nom pour chacun.
    const names = Array.from({ length: 30 }, (_, index) => {
      const date = index < 11 ? { month: 2, day: index + 18 } : { month: 3, day: index - 10 };
      return /^Luna (.*)\. Anno/u.exec(describeMoon({ year: 2026, ...date }))![1];
    });
    expect(names).toEqual(MOON_DAY_NAMES);
  });

  test('ces mots ne sont pas dans la base : la phrase de la règle dit d’où ils viennent', () => {
    expect(getRuleCatalogueEntry('prime.martyrology-moon').summary).toContain('code de Divinum Officium');
  });
});

describe('martyrologe', () => {
  const headers = [...day('07-08', 'Primus fictus.\n\nSecundus fictus.\n'), ...CONCLUSION];

  test('celui du lendemain : date et lune, éloges, conclusion', () => {
    expect(readLines({ headers })).toEqual([
      heading('07-08', 2026, 7, 8),
      'r. Primus fictus.\nr. Secundus fictus.',
      'V. Finis fictus.\n$Deo gratias',
    ]);
    const context = createTestPrime({ headers });
    readMartyrology(context);
    expect(listRules(context)).toEqual(['prime.martyrology-of-the-next-day', 'prime.martyrology-moon']);
  });

  test('une rubrique et une ligne de quatre signes restent sans marque ; « _ » et lignes vides ôtées', () => {
    const entries = '/:Rubrica ficta.:/\n\nAbcd\n_\n\nAbcde\n _ \n';
    expect(readLines({ headers: [...day('07-08', entries), ...CONCLUSION] })[1]).toBe(
      '/:Rubrica ficta.:/\nAbcd\nr. Abcde',
    );
  });

  test('31 décembre : le 1er janvier, sa lune et l’année qui commence', () => {
    const [title] = readLines({ date: '2026-12-31', headers: [...day('01-01', 'Ficta.'), ...CONCLUSION] });
    expect(title).toBe(heading('01-01', 2027, 1, 1));
    expect(title).toContain('Anno Dómini 2027');
  });

  test('sources : la date, l’annonce, les éloges et la conclusion ont chacune la leur', () => {
    const all = [...headers, ...movable({ 'Pent06-3': 'Annuntiatio ficta.' })];
    const items = readMartyrology(createTestPrime({ headers: all }));
    const sources = items.map((item) =>
      item.kind === 'script' ? item.sources.map(({ file, section }) => `${file} [${section}]`) : [],
    );
    expect(sources).toEqual([
      ['Martyrologium/07-08 [Titulus]'],
      ['Martyrologium/Mobile [Pent06-3]'],
      ['Martyrologium/07-08 [Martyrologium]'],
      ['Psalterium/Common/Prayers [Conclmart]'],
    ]);
  });

  test('fichier absent : la date, les éloges et la conclusion disent leur absence', () => {
    expect(readLines({})).toEqual([
      '<Martyrologium/07-08 [Titulus]>',
      '<Martyrologium/07-08 [Martyrologium]>',
      '<Psalterium/Common/Prayers [Conclmart]>',
    ]);
  });
});

describe('un texte attendu qui manque est dit absent', () => {
  test('les éloges, sauf le 24 février bissextile, seul jour qui n’en a pas ; l’annonce mobile reste', () => {
    const headers = [...day('05-14', null), ...CONCLUSION, ...movable({ 'Pasc5-4': 'Ascensio ficta.' })];
    expect(readLines({ date: '2026-05-13', headers }).slice(1, -1)).toEqual([
      'r. Ascensio ficta.\n\n',
      '<Martyrologium/05-14 [Martyrologium]>',
    ]);
    const leapDay = [...day('02-29', null), ...CONCLUSION];
    expect(readLines({ date: '2028-02-23', headers: leapDay })).toHaveLength(2);
  });

  test('l’annonce que DO nomme : Pâques, le Christ Roi, les défunts ; aucune autre', () => {
    const readAnnouncement = (date: string, key: string, input: TestPrime = {}) =>
      readLines({ ...input, date, headers: [...day(key, 'Elogium.'), ...CONCLUSION] })[1];
    expect(readAnnouncement('2026-04-05', '04-06')).toBe('<Martyrologium/Mobile [Pasc0-1]>');
    expect(readAnnouncement('2026-10-24', '10-25')).toBe('<Martyrologium/Mobile [10-DU]>');
    const dead = { day: { commune: { type: 'ex', file: 'Commune/C9' } } };
    expect(readAnnouncement('2026-11-02', '11-03', dead)).toBe('<Martyrologium/Mobile [Defuncti]>');
    expect(readAnnouncement('2026-05-13', '05-14')).toBe('r. Elogium.');
  });
});

describe('février d’une année bissextile', () => {
  const february = ['02-23', '02-24', '02-25', '02-26', '02-27', '02-28', '03-01'];
  const headers = [
    ...february.flatMap((key) => day(key, `Elogium ${key}.`)),
    ...day('02-29', null),
    ...CONCLUSION,
  ];
  const readDay = (date: string) => readLines({ date, headers });

  test('le 24 n’a que sa date ; du 25 au 29, les éloges du 24 au 28, sous la lune du jour civil', () => {
    expect(readDay('2028-02-22')[1]).toBe('r. Elogium 02-23.');
    expect(readDay('2028-02-23')).toEqual([heading('02-29', 2028, 2, 24), 'V. Finis fictus.\n$Deo gratias']);
    const later = [24, 25, 26, 27, 28].map((civilDay) => readDay(`2028-02-${civilDay}`).slice(0, 2));
    expect(later).toEqual(
      [24, 25, 26, 27, 28].map((fileDay) => [
        heading(`02-${fileDay}`, 2028, 2, fileDay + 1),
        `r. Elogium 02-${fileDay}.`,
      ]),
    );
    expect(readDay('2028-02-29')[0]).toBe(heading('03-01', 2028, 3, 1));
  });

  test('année commune : aucun décalage', () => {
    expect(readDay('2027-02-23').slice(0, 2)).toEqual([heading('02-24', 2027, 2, 24), 'r. Elogium 02-24.']);
    expect(readDay('2027-02-28')[0]).toBe(heading('03-01', 2027, 3, 1));
  });

  test('un éloge qui dépend de l’année bissextile', () => {
    const entries = 'Semper.\n\nBissextili.\n(anno communi omittitur)\n';
    const both = [...day('02-23', entries), ...CONCLUSION];
    expect(readLines({ date: '2028-02-22', headers: both })[1]).toBe('r. Semper.\nr. Bissextili.');
    expect(readLines({ date: '2027-02-22', headers: both })[1]).toBe('r. Semper.');
  });

  test('un éloge que ses conditions vident vaut un éloge absent : ni annonce, ni ligne vide', () => {
    const empty = [...day('02-23', 'Solus.\n(anno communi omittitur)\n'), ...CONCLUSION];
    expect(readLines({ date: '2027-02-22', headers: empty })).toHaveLength(2);
    expect(readLines({ date: '2028-02-22', headers: empty })).toHaveLength(3);
  });

  test('règle notée, le 23 février bissextile seulement', () => {
    const listLeapRules = (date: string) => {
      const context = createTestPrime({ date, headers });
      readMartyrology(context);
      return listRules(context).filter((id) => id === 'prime.martyrology-leap-day');
    };
    expect(listLeapRules('2028-02-23')).toHaveLength(1);
    expect([...listLeapRules('2028-02-24'), ...listLeapRules('2027-02-23')]).toEqual([]);
  });

  test('sans éloge, pas d’annonce mobile, comme DO : les Cendres du 24 février 2072', () => {
    const ashWednesday = movable({ 'Quadp3-3': 'Dies ficta.' });
    const read = (date: string) => readLines({ date, headers: [...headers, ...ashWednesday] });
    expect(read('2072-02-23')).toHaveLength(2);
    // En 2026, les Cendres sont le 18 février ; en 2027, le 10.
    const common = [...day('02-18', 'Elogium.'), ...CONCLUSION, ...ashWednesday];
    expect(readLines({ date: '2026-02-17', headers: common })[1]).toBe('r. Dies ficta.\n\n');
  });
});

describe('annonces mobiles', () => {
  /** Chaque jour a un éloge ; l'annonce est la deuxième ligne, s'il y en a une. */
  const announce = (date: string, input: TestPrime = {}) => {
    const context = createTestPrime({
      ...input,
      date,
      headers: [
        ...[
          '04-06',
          '04-07',
          '05-14',
          '07-26',
          '10-24',
          '10-25',
          '10-26',
          '10-31',
          '11-01',
          '11-03',
          '12-25',
        ].flatMap((key) => day(key, 'Elogium.')),
        ...CONCLUSION,
        ...movable({
          'Pasc0-1': 'Pascha fictum.',
          'Pasc5-4': 'Ascensio ficta.\nAltera linea.',
          '10-DU': 'Rex fictus.',
          Defuncti: 'Defuncti ficti.',
          'Nat25-5': 'Numquam.',
        }),
      ],
    });
    const items = readMartyrology(context).map(readItem);
    const rules = listRules(context).filter((id) => /movable|dead|easter/u.test(id));
    return [items.length === 4 ? items[1]!.trimEnd() : null, rules];
  };

  test('la fête du lendemain, par sa semaine et sa férie ; une seule marque pour deux lignes', () => {
    expect(announce('2026-05-13')).toEqual([
      'r. Ascensio ficta.\nAltera linea.',
      ['prime.martyrology-movable-announcement'],
    ]);
  });

  test('Pâques : le jour même, sous sa règle ; rien le lundi', () => {
    expect(announce('2026-04-05')).toEqual(['r. Pascha fictum.', ['prime.martyrology-easter']]);
    expect(announce('2026-04-06')).toEqual([null, []]);
  });

  test('deux lignes vides entre l’annonce et les éloges, comme chez DO ; aucune sans annonce', () => {
    const headers = [
      ...day('05-14', 'Elogium.'),
      ...day('05-15', 'Elogium.'),
      ...CONCLUSION,
      ...movable({ 'Pasc5-4': 'Ascensio ficta.' }),
    ];
    const readBody = (date: string) => readLines({ date, headers }).slice(1, -1).join('\n').split('\n');
    expect(readBody('2026-05-13')).toEqual(['r. Ascensio ficta.', '', '', 'r. Elogium.']);
    expect(readBody('2026-05-14')).toEqual(['r. Elogium.']);
  });

  test('le Christ Roi : le samedi 24 au 30 octobre', () => {
    const king = ['r. Rex fictus.', ['prime.martyrology-movable-announcement']];
    expect(announce('2026-10-24')).toEqual(king);
    expect(announce('2027-10-30')).toEqual(king);
    // Un samedi 23 ou 31 octobre, un dimanche 25, un samedi 25 juillet.
    for (const date of ['2027-10-23', '2026-10-31', '2026-10-25', '2026-07-25'])
      expect(announce(date)).toEqual([null, []]);
  });

  test('aux défunts : leur annonce, avec les éloges du lendemain', () => {
    const commune = { type: 'ex', file: 'Commune/C9' };
    expect(announce('2026-11-02', { day: { commune } })).toEqual([
      'r. Defuncti ficti.',
      ['prime.martyrology-of-the-dead'],
    ]);
    expect(announce('2026-11-02')).toEqual([null, []]);
    expect(announce('2026-11-02', { day: { commune: { ...commune, type: 'vide' } } })).toEqual([null, []]);
    expect(announce('2026-11-02', { day: { commune: { ...commune, file: 'Commune/C8' } } })).toEqual([
      null,
      [],
    ]);
  });
});
