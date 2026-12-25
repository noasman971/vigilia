// Mémoires de Laudes et de Vêpres (lot L11 ; docs/office.md, 8.2) : leur forme, où se cherche chaque texte, la conclusion
// unique, les mémoires écrites dans un office et celles des vigiles.
import { describe, expect, test } from 'vitest';
import type { HourCommemoration } from '../../../src/office/office-types.ts';
import type { TestHeader } from '../../support/calendar-data.ts';
import type { TestHour } from '../../support/hour-context.ts';
import { officeSections } from '../../support/office-texts.ts';
import {
  createCommemoration,
  createOrationContext,
  listOrationRules,
  readParts,
} from '../../support/orations.ts';

const MAJOR_SPECIAL = 'Psalterium/Special/Major Special';

/** Office commémoré complet, sauf ce que `sections` change ou ôte (`null`). */
function memorySections(
  file: string,
  sections: Readonly<Record<string, string | null>> = {},
): readonly TestHeader[] {
  const all = {
    Rank: 'S. Ficti;;Simplex;;1.1',
    'Ant 2': 'Antiphona * Laudum.',
    'Versum 2': 'V. Versus Laudum.\nR. Responsum Laudum.',
    Oratio: 'Memoria.\n$Per Dominum',
    ...sections,
  };
  const kept = Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== null);
  return officeSections(file, Object.fromEntries(kept));
}

/** Paragraphes des mémoires d'une heure, et les règles notées. */
function readMemories(
  commemorations: readonly HourCommemoration[],
  texts: readonly TestHeader[],
  given: TestHour = {},
) {
  const context = createOrationContext({
    ...given,
    office: { ...given.office, commemorations },
    sections: { Oratio: 'v. Festi.\n$Qui vivis', ...given.sections },
    texts,
  });
  const { oration, commemorations: blocks = [] } = readParts(context);
  return { oration, blocks, rules: listOrationRules(context) };
}

const FILE = 'Sancti/07-06';

describe('forme d’une mémoire (n. 251)', () => {
  test('titre, antienne sans astérisque, verset, « $Oremus », oraison ; puis la conclusion à part', () => {
    const { oration, blocks, rules } = readMemories([createCommemoration(FILE)], memorySections(FILE));
    expect(oration?.[0]).toMatch(/v\. Festi\.\n\$Qui vivis$/u);
    expect(blocks).toEqual([
      '_\n!Memoria ficta S. Ficti\nAnt. Antiphona Laudum.\n_\nV. Versus Laudum.\nR. Responsum Laudum.\n_\n$Oremus\nv. Memoria.',
      '$Per Dominum',
    ]);
    expect(rules).toEqual([
      ['own-collect', 'Sancti/07-07'],
      ['commemoration', 'S. Ficti'],
      ['single-conclusion'],
    ]);
  });

  test('deux mémoires : une seule conclusion, celle de la dernière (n. 249)', () => {
    const other = 'Sancti/07-05';
    const texts = [
      ...memorySections(FILE),
      ...memorySections(other, { Oratio: 'Altera.\n$Qui tecum\n\n_', Officium: 'S. Alteri' }),
    ];
    const { blocks } = readMemories([createCommemoration(FILE), createCommemoration(other)], texts);
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toMatch(/S\. Ficti[\s\S]*v\. Memoria\.$/u);
    expect(blocks[1]).toMatch(/S\. Alteri[\s\S]*v\. Altera\.$/u);
    // Les lignes vides et « _ » qui suivent la conclusion partent avec elle.
    expect(blocks[2]).toBe('$Qui tecum\n\n_');
  });

  test('dernière mémoire sans conclusion : celle d’avant se dit ; aucune conclusion : aucun paragraphe de plus', () => {
    const other = 'Sancti/07-05';
    const texts = [...memorySections(FILE), ...memorySections(other, { Oratio: 'Altera.' })];
    const both = [createCommemoration(FILE), createCommemoration(other)];
    expect(readMemories(both, texts).blocks.at(-1)).toBe('$Per Dominum');
    const { blocks, rules } = readMemories([createCommemoration(other)], texts);
    expect(blocks).toHaveLength(1);
    expect(rules.map(([rule]) => rule)).not.toContain('single-conclusion');
  });

  test('sans mémoire, une seule partie ; au Petit Office, aucune mémoire du jour', () => {
    expect(readMemories([], []).blocks).toEqual([]);
    const context = createOrationContext({
      office: { commemorations: [createCommemoration(FILE)] },
      sections: { Oratio: 'v. Festi.' },
      texts: memorySections(FILE),
    });
    const littleOffice = { ...context, office: { ...context.office, kind: 'little-office' as const } };
    expect(Object.keys(readParts(littleOffice))).toEqual(['oration']);
  });

  test('un texte qui manque est une absence, à sa place', () => {
    const texts = memorySections(FILE, { 'Ant 2': null, 'Versum 2': null, Oratio: null });
    expect(readMemories([createCommemoration(FILE)], texts).blocks).toEqual([
      `_\n!Memoria ficta S. Ficti\n<${FILE} [Ant 2]>\n<${FILE} [Versum 2]>\n<${FILE} [Oratio]>`,
    ]);
  });
});

describe('où se cherche chaque texte (n. 252)', () => {
  const read = (memory: HourCommemoration, texts: readonly TestHeader[], given: TestHour = {}) => {
    const { blocks, rules } = readMemories([memory], texts, given);
    return { lines: (blocks[0] ?? '').split('\n'), rules };
  };
  const vespers = (side: 1 | 3) => ({ office: { hour: 'vespers', side } }) as const;

  test('le côté de la mémoire, puis l’autre', () => {
    const texts = memorySections(FILE, {
      'Ant 1': 'Antiphona prima.',
      'Ant 2': null,
      'Versum 1': 'V. Versus primus.\nR. R.',
      'Versum 2': null,
    });
    expect(
      read(createCommemoration(FILE, { side: 1, origin: 'next-day' }), texts, vespers(1)).lines,
    ).toContain('Ant. Antiphona prima.');
    const second = read(createCommemoration(FILE, { side: 3 }), texts, vespers(3)).lines;
    expect(second).toContain('Ant. Antiphona prima.');
    expect(second).toContain('V. Versus primus.');
    const both = [...texts, ...officeSections(FILE, { 'Ant 3': 'Antiphona tertia.' })];
    expect(read(createCommemoration(FILE, { side: 3 }), both, vespers(3)).lines).toContain(
      'Ant. Antiphona tertia.',
    );
  });

  test('l’oraison : [Oratio], puis celle du côté, de l’autre côté, du commun', () => {
    const memory = createCommemoration(FILE, { side: 3 });
    const readCollect = (sections: Readonly<Record<string, string | null>>) => {
      const texts = [
        ...memorySections(FILE, { Rank: 'S. Ficti;;Simplex;;1.1;;vide C9', ...sections }),
        ...officeSections('Commune/C9', { Oratio: 'Communis.' }),
      ];
      return read(memory, texts, vespers(3)).lines.at(-1);
    };
    expect(readCollect({ Oratio: 'Propria.', 'Oratio 3': 'Tertia.' })).toBe('v. Propria.');
    expect(readCollect({ Oratio: null, 'Oratio 1': 'Prima.', 'Oratio 3': 'Tertia.' })).toBe('v. Tertia.');
    expect(readCollect({ Oratio: null, 'Oratio 1': 'Prima.' })).toBe('v. Prima.');
    expect(readCollect({ Oratio: null })).toBe('v. Communis.');
  });

  const COMMONS = [
    ...officeSections('Commune/C2', {
      Rank: 'Communis;;Duplex;;3;;ex C3',
      'Ant 2': 'Antiphona N. communis.',
      Oratio: 'Oratio N. communis.',
    }),
    ...officeSections('Commune/C3', { 'Ant 2': 'Alia.', 'Versum 2': 'V. Versus N. alius.\nR. R.' }),
    ...officeSections('Commune/C2p', { Rank: 'Communis;;Duplex;;3;;ex C3', 'Ant 2': 'Paschalis.' }),
    ...officeSections('Commune/C3p', { 'Versum 2': 'V. Paschalis.\nR. R.' }),
  ];
  const fromCommon = memorySections(FILE, {
    Rank: 'S. Ficti;;Simplex;;1.1;;ex C2',
    Name: 'Ficti',
    'Ant 2': null,
    'Versum 2': null,
    Oratio: null,
  });

  test('le commun, puis le commun de ce commun ; le nom du saint, sauf au verset', () => {
    const { lines, rules } = read(createCommemoration(FILE), [...COMMONS, ...fromCommon]);
    expect(lines).toEqual([
      ...['_', '!Memoria ficta S. Ficti', 'Ant. Antiphona Ficti communis.', '_'],
      ...['V. Versus N. alius.', 'R. R.', '_', '$Oremus', 'v. Oratio Ficti communis.'],
    ]);
    expect(rules.filter(([rule]) => rule === 'commemoration-from-common')).toEqual([
      ['commemoration-from-common', 'oraison', 'Commune/C2'],
      ['commemoration-from-common', 'antienne', 'Commune/C2'],
      ['commemoration-from-common', 'verset', 'Commune/C3'],
    ]);
  });

  test('[Name] absent, ou vidé par ses conditions : l’antienne prend le nom de l’office, l’oraison garde « N. »', () => {
    // `replaceNdot` de DO se rabat sur le nom du gagnant ; l'oraison ne l'appelle qu'avec un nom.
    const given = { sections: { Name: 'Festivi' } };
    const emptied = '(rubrica 1570)\nFicti';
    const readWith = (Name: string | null) => {
      const memory = fromCommon.filter(({ section }) => section !== 'Name');
      const name = Name === null ? [] : officeSections(FILE, { Name });
      return read(createCommemoration(FILE), [...COMMONS, ...memory, ...name], given).lines;
    };
    for (const lines of [readWith(null), readWith(emptied)]) {
      expect(lines).toContain('Ant. Antiphona Festivi communis.');
      expect(lines).toContain('v. Oratio N. communis.');
    }
  });

  test('temps pascal : la forme pascale de chaque commun, et l’alléluia', () => {
    const { lines } = read(createCommemoration(FILE), [...COMMONS, ...fromCommon], {
      office: { week: 'Pasc2' },
    });
    expect(lines).toContain('Ant. Paschalis, allelúja.');
    expect(lines).toContain('V. Paschalis, allelúja.');
  });

  test('un commun qui est un autre office se lit tel quel ; C10, C2v et C3p ne changent pas de forme', () => {
    const readCommon = (name: string, file: string) => {
      const texts = [
        ...memorySections(FILE, { Rank: `S. Ficti;;Simplex;;1.1;;vide ${name}`, 'Ant 2': null }),
        ...officeSections(file, { 'Ant 2': 'Antiphona alius.' }),
      ];
      return read(createCommemoration(FILE), texts, { office: { week: 'Pasc2' } }).lines[2];
    };
    expect(readCommon('Sancti/01-01', 'Sancti/01-01')).toMatch(/alius/u);
    expect(readCommon('C10', 'Commune/C10')).toMatch(/alius/u);
    expect(readCommon('C2v', 'Commune/C2v')).toMatch(/alius/u);
    expect(readCommon('C3p', 'Commune/C3p')).toMatch(/alius/u);
    expect(readCommon('C3a', 'Commune/C3ap')).toMatch(/alius/u);
  });

  const PSALTER = officeSections(MAJOR_SPECIAL, {
    'Feria Versum 2': 'V. Versus feriæ.\nR. R.',
    'Feria Ant 3': 'Antiphona * feriæ.',
    'Adv Ant 17': 'O ficta.',
    'Adv Ant 21': 'O altera.',
    'Adv Ant 23': 'O ultima.',
    'Adv Ant 21L': 'Laudes ficta.',
    'Adv Ant 23L': 'Laudes altera.',
  });

  test('le verset, enfin, dans le psautier ; un dimanche après l’Épiphanie, l’antienne de la férie', () => {
    const readSunday = (file: string) =>
      read(createCommemoration(file), [
        ...PSALTER,
        ...memorySections(file, { 'Ant 2': null, 'Versum 2': null }),
      ]);
    const { lines, rules } = readSunday('Tempora/Epi4-0');
    expect(lines).toContain('Ant. Antiphona feriæ.');
    expect(lines).toContain('V. Versus feriæ.');
    expect(rules.filter(([rule]) => rule === 'commemoration-from-psalter')).toEqual([
      ['commemoration-from-psalter', 'antienne'],
      ['commemoration-from-psalter', 'verset'],
    ]);
    expect(readSunday('Tempora/Epi1-0').lines).toContain('<Tempora/Epi1-0 [Ant 2]>');
  });

  test('férie de l’Avent : antiennes « O » à Vêpres du 17 au 23 ; à Laudes, les 21 et 23', () => {
    const readFerial = (hour: 'lauds' | 'vespers', day: number, file = 'Tempora/Adv4-1') => {
      const side = hour === 'lauds' ? 2 : 3;
      const texts = [...PSALTER, ...memorySections(file, { 'Ant 3': 'Antiphona feriæ.' })];
      const given = { date: `2026-12-${day}`, office: { hour, side, week: 'Adv4' } } as const;
      return read(createCommemoration(file, { side }), texts, given).lines[2];
    };
    expect(readFerial('vespers', 16)).toBe('Ant. Antiphona feriæ.');
    expect(readFerial('vespers', 17)).toBe('Ant. O ficta.');
    expect(readFerial('vespers', 23)).toBe('Ant. O ultima.');
    expect(readFerial('vespers', 24)).toBe('Ant. Antiphona feriæ.');
    expect(readFerial('lauds', 21)).toBe('Ant. Laudes ficta.');
    expect(readFerial('lauds', 22)).toBe('Ant. Antiphona Laudum.');
    expect(readFerial('lauds', 23)).toBe('Ant. Laudes altera.');
    expect(readFerial('vespers', 21, 'Sancti/12-21')).toBe('Ant. Antiphona feriæ.');
    // Section absente de la base : une absence, non l'antienne de la férie.
    expect(readFerial('vespers', 18)).toBe(`<${MAJOR_SPECIAL} [Adv Ant 18]>`);
  });

  test('en novembre, le 21 n’a pas d’antienne « O »', () => {
    const file = 'Tempora/Pent26-6';
    const texts = [...PSALTER, ...memorySections(file)];
    const { lines } = read(createCommemoration(file), texts, { date: '2026-11-21' });
    expect(lines[2]).toBe('Ant. Antiphona Laudum.');
  });

  test('« Oratio Dominica » : l’oraison du dimanche, [OratioW] d’abord ; Epi1 lit Epi1-0a (`or` l. 730)', () => {
    const readFerial = (file: string, sections: readonly TestHeader[], rule = 'Oratio Dominica') =>
      read(createCommemoration(file, { rule }), [
        ...memorySections(file, { Oratio: null }),
        ...sections,
      ]).lines.at(-1);
    const trinity = officeSections('Tempora/Pent01-0', { Oratio: 'Trinitas.', OratioW: 'Dominica.' });
    expect(readFerial('Tempora/Pent01-2', trinity)).toBe('v. Dominica.');
    expect(readFerial('Tempora/Pent01-2', trinity, '')).toBe('<Tempora/Pent01-2 [Oratio]>');
    const epiphany = [
      ...officeSections('Tempora/Epi1-0', { Oratio: 'Sacra Familia.' }),
      ...officeSections('Tempora/Epi1-0a', { Oratio: 'Dominica infra octavam.' }),
    ];
    expect(readFerial('Tempora/Epi1-3', epiphany)).toBe('v. Dominica infra octavam.');
  });

  test('« Oratio Dominica » change aussi l’antienne d’une férie après l’Épiphanie, comme DO (`or` l. 731, 765)', () => {
    const file = 'Tempora/Epi3-2';
    const texts = [
      ...PSALTER,
      ...memorySections(file, { Oratio: null, 'Ant 2': null }),
      ...officeSections('Tempora/Epi3-0', { Oratio: 'Dominica.' }),
    ];
    const memory = createCommemoration(file, { rule: 'Oratio Dominica' });
    expect(read(memory, texts).lines[2]).toBe('Ant. Antiphona feriæ.');
  });

  test('dimanche qui commence aux premières Vêpres : la semaine du mois du lendemain', () => {
    const file = 'Tempora/Pent13-0';
    // Samedi 29 août 2026 : quatrième semaine d'août ; dimanche 30, la cinquième.
    const texts = [
      ...memorySections(file, { 'Ant 1': 'Antiphona Dominicæ.', 'Versum 1': 'V. V.\nR. R.' }),
      ...officeSections('Tempora/084-6', { 'Ant 1': 'Antiphona sabbati.', Rank: 'Sabbatum;;Feria;;1' }),
      ...officeSections('Tempora/085-0', { 'Ant 1': 'Antiphona sequentis.', Rank: 'Sequens;;Duplex;;5' }),
    ];
    const readAt = (side: 1 | 3, origin: 'next-day' | 'day') =>
      read(createCommemoration(file, { side, origin }), texts, {
        date: '2026-08-29',
        office: { hour: 'vespers', side, dayOfWeek: 6 },
      }).lines.slice(1, 3);
    expect(readAt(1, 'next-day')).toEqual(['!Memoria ficta Sequens', 'Ant. Antiphona sequentis.']);
    expect(readAt(3, 'day')).toEqual(['!Memoria ficta Sabbatum', 'Ant. Antiphona sabbati.']);
  });
});

describe('mémoire écrite dans un office', () => {
  const HOST = 'Tempora/Quad5-5Feria';
  const embedded = (given: Partial<HourCommemoration> = {}) =>
    createCommemoration(HOST, { origin: 'embedded', key: '9901', ...given });
  const piece = (title: string) =>
    `!Commemoratio ${title}\nAnt. A.\n_\nV. V.\nR. R.\n_\n$Oremus\nv. ${title}.\n$Per Dominum\n`;
  const read = (
    commemorations: readonly HourCommemoration[],
    sections: Readonly<Record<string, string>>,
    texts: readonly TestHeader[] = [],
  ) =>
    readMemories(commemorations, [...officeSections(HOST, sections), ...texts], { office: { file: HOST } });

  test('[Commemoratio <côté>], sinon [Commemoratio] ; sa conclusion se dit à la fin', () => {
    const { blocks, rules } = read([embedded()], { Commemoratio: piece('Prima') });
    expect(blocks).toEqual([
      '_\n!Commemoratio Prima\nAnt. A.\n_\nV. V.\nR. R.\n_\n$Oremus\nv. Prima.',
      '$Per Dominum',
    ]);
    expect(rules).toContainEqual(['embedded-commemoration', HOST]);
    const both = { Commemoratio: piece('Prima'), 'Commemoratio 2': piece('Laudum') };
    expect(read([embedded()], both).blocks[0]).toContain('v. Laudum.');
  });

  test('renvoi développé, « v. » mis après « $Oremus » (getrefs)', () => {
    const texts = memorySections('Sancti/09-15', { Officium: 'Fictarum' });
    const { blocks } = read([embedded()], { 'Commemoratio 2': '@Sancti/09-15:Oratio' }, texts);
    expect(blocks[0]).toBe(
      '_\n!Commemoratio Fictarum\nAnt. Antiphona Laudum.\n_\nV. Versus Laudum.\nR. Responsum Laudum.\n_\n$Oremus\nv. Memoria.',
    );
  });

  test('plusieurs pièces : chacune à son rang parmi celles de sa sorte ; un titre perdu à la coupe revient', () => {
    const text = `${piece('Prima')}${piece('Secunda')}`;
    const memories = [embedded(), embedded({ key: '9902' })];
    const { blocks } = read(memories, { Commemoratio: text });
    expect(blocks[0]).toMatch(/^_\n!Commemoratio Prima\n/u);
    expect(blocks[1]).toMatch(/^_\n!Commemoratio Secunda\n/u);
  });

  test('sortes : le dernier dimanche (clé 3000), l’octave (79…), les autres (99…)', () => {
    const text = ['Octavæ fictæ', 'Dominica prima', 'Dominica altera', 'Sanctorum'].map(piece).join('');
    const readChristmas = (key: string) =>
      readMemories([embedded({ key })], officeSections(HOST, { Commemoratio: text }), {
        date: '2026-12-29',
        office: { file: HOST },
      }).blocks[0]?.split('\n')[1];
    expect(readChristmas('3000')).toBe('!Commemoratio Dominica altera');
    expect(readChristmas('7901')).toBe('!Commemoratio Octavæ fictæ');
    expect(readChristmas('9904')).toBe('!Commemoratio Sanctorum');
    // Hors de l'octave de Noël, DO écarte le dimanche et l'octave (`nooctnat`).
    expect(read([embedded({ key: '9904' })], { Commemoratio: text }).blocks[0]).toContain('Sanctorum');
    expect(read([embedded({ key: '3000' })], { Commemoratio: text }).blocks).toEqual([
      `<${HOST} [Commemoratio 2]>`,
    ]);
  });

  test('octave écrite dans l’office concurrent : clé d’une autre mémoire (`or` l. 436-446)', () => {
    const { blocks } = readMemories(
      [embedded({ key: '9902' })],
      officeSections(HOST, { Commemoratio: piece('Octavæ fictæ') }),
      { date: '2026-12-29', office: { file: HOST } },
    );
    expect(blocks[0]).toContain('!Commemoratio Octavæ fictæ');
  });

  test('section absente : une absence', () => {
    expect(read([embedded()], {}).blocks).toEqual([`<${HOST} [Commemoratio 2]>`]);
  });
});

describe('mémoire d’une vigile (n. 252)', () => {
  const VIGIL = 'Sancti/06-28';
  const FERIAL = officeSections(MAJOR_SPECIAL, {
    'Feria Ant 2': 'Antiphona * feriæ.',
    'Feria Versum 2': 'V. Versus feriæ.\nR. R.',
  });
  const read = (sections: Readonly<Record<string, string>>, texts: readonly TestHeader[] = []) =>
    readMemories(
      [createCommemoration(VIGIL, { origin: 'vigil' })],
      [...FERIAL, ...officeSections(VIGIL, sections), ...texts],
    );

  test('titre après deux points ; antienne et verset de la férie ; oraison propre', () => {
    const { blocks, rules } = read({
      Rank: 'In Vigilia ficta;;Simplex;;1.5',
      Oratio: 'Vigilia.\n$Per Dominum',
    });
    expect(blocks).toEqual([
      '_\n!Memoria ficta: In Vigilia ficta\nAnt. Antiphona feriæ.\n_\nV. Versus feriæ.\nR. R.\n_\n$Oremus\nv. Vigilia.',
      '$Per Dominum',
    ]);
    expect(rules).toContainEqual(['vigil-commemoration', 'In Vigilia ficta']);
  });

  test('titre écrit dans l’oraison : à la place de celui de l’office', () => {
    const { blocks } = read({
      Rank: 'In Vigilia ficta;;Simplex;;1.5',
      Oratio: '!Titulus fictus\nVigilia.\n$Per Dominum',
    });
    expect(blocks[0]).toMatch(/^_\n!Titulus fictus\nAnt\./u);
    expect(blocks[0]).toMatch(/\$Oremus\nv\. Vigilia\.$/u);
  });

  test('sans oraison : celle du commun des vigiles des apôtres, avec le nom ; sinon une absence', () => {
    const common = officeSections('Commune/C1v', { Oratio: 'Vigilia N. apostoli.' });
    const sections = { Rank: 'In Vigilia ficta;;Simplex;;1.5;;ex C1v', Name: 'Ficti' };
    expect(read(sections, common).blocks[0]).toMatch(/v\. Vigilia Ficti apostoli\.$/u);
    const without = { ...sections, Rank: 'In Vigilia ficta;;Simplex;;1.5' };
    expect(read(without, common).blocks[0]).toMatch(/<Sancti\/06-28 \[Oratio\]>$/u);
    expect(read(sections).blocks[0]).toMatch(/<Sancti\/06-28 \[Oratio\]>$/u);
  });
});
