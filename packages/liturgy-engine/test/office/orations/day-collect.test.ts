// Oraison de toute heure (lot L11 ; docs/office.md, 8.1) : ce qui la précède, où elle se cherche, l'autre apôtre, le nom.
import { describe, expect, test } from 'vitest';
import { OFFICE_HOURS } from '../../../src/office/office-types.ts';
import { officeSections } from '../../support/office-texts.ts';
import type { TestHour } from '../../support/hour-context.ts';
import {
  createOrationContext,
  listOrationRules,
  listSources,
  readCollect,
  readParts,
} from '../../support/orations.ts';

const COLLECT = 'Oratio ficta.\n$Per Dominum';

describe('ce qui précède l’oraison (n. 247)', () => {
  const read = (hasPreces: boolean, isPriest: boolean) => {
    const context = createOrationContext({ sections: { Oratio: COLLECT }, isPriest });
    return { parts: readParts(context, { hasPreces }), rules: listOrationRules(context) };
  };

  test('salut, « Orémus » de la base, oraison avec sa conclusion', () => {
    const { parts, rules } = read(false, false);
    expect(parts).toEqual({
      oration: ['&Dominus_vobiscum\nv. Precemur fictum.\nv. Oratio ficta.\n$Per Dominum'],
    });
    expect(rules).toEqual([['own-collect', 'Sancti/07-07']]);
  });

  test('après les prières : l’avis de DO à la place du salut, sauf pour un prêtre', () => {
    const { parts, rules } = read(true, false);
    expect(parts.oration?.[0]).toMatch(/^\/:avis fictus:\/\nv\. Precemur fictum\.\nv\. Oratio/u);
    expect(rules.map(([rule]) => rule)).toContain('greeting-already-said');
    expect(read(true, true).parts.oration?.[0]).toMatch(/^&Dominus_vobiscum\nv\. Precemur/u);
  });

  test('« Limit … Oratio » : l’oraison seule, à toute heure, Prime et Complies comprises', () => {
    for (const hour of OFFICE_HOURS) {
      const context = createOrationContext({
        office: { hour, rank: 7 },
        rule: ['Limit Benedictiones Oratio'],
        sections: { Oratio: '$Pater fictum\nv. Oratio ficta.\n' },
      });
      expect(readParts(context), hour).toEqual({ oration: ['$Pater fictum\nv. Oratio ficta.'] });
      expect(listOrationRules(context).map(([rule]) => rule)).toContain('written-with-its-prayers');
    }
  });

  test('un mot ou l’avis qui manque à la base est une absence', () => {
    const context = createOrationContext({ sections: { Oratio: COLLECT } });
    const withoutWord = { ...context, texts: { ...context.texts } };
    const texts = { ...context.reader.texts, listVariants: () => [], hasFile: () => false };
    const emptied = { ...withoutWord.texts, reader: { ...context.reader, texts } };
    expect(readParts({ ...context, texts: emptied, reader: emptied.reader }, { hasPreces: true })).toEqual({
      oration: [
        '<Psalterium/Common/Prayers [Dominus]>\n<Psalterium/Common/Translate [Oremus]>\n<Sancti/07-07 [Oratio]>',
      ],
    });
  });
});

describe('où se cherche l’oraison', () => {
  test('« v. » mis en tête d’un texte, une fois ; jamais devant un appel, un titre, une rubrique', () => {
    expect(readCollect({ sections: { Oratio: 'Oratio.' } })).toBe('v. Oratio.');
    expect(readCollect({ sections: { Oratio: 'v. Oratio.' } })).toBe('v. Oratio.');
    for (const first of ['$Pater', '&Gloria', '!Titulus', '/:rubrica:/', '{:nota:}']) {
      expect(readCollect({ sections: { Oratio: first } })).toBe(first);
    }
  });

  test('[Oratio <côté>] passe avant [Oratio] : le côté de l’office à Vêpres, 2 ailleurs', () => {
    const sections = {
      Oratio: 'v. Communis.',
      'Oratio 1': 'v. Prima.',
      'Oratio 2': 'v. Laudes.',
      'Oratio 3': 'v. Tertia.',
    };
    const read = (hour: 'lauds' | 'none' | 'vespers', side: 1 | 2 | 3) =>
      readCollect({ office: { hour, side }, sections });
    expect(read('lauds', 2)).toBe('v. Laudes.');
    expect(read('none', 2)).toBe('v. Laudes.');
    expect(read('vespers', 1)).toBe('v. Prima.');
    expect(read('vespers', 3)).toBe('v. Tertia.');
    expect(readCollect({ sections: { Oratio: 'v. Communis.', 'Oratio 3': 'v. Tertia.' } })).toBe(
      'v. Communis.',
    );
    // Complies des IIes Vêpres : côté 2, comme toute heure hors de Vêpres (`or` l. 32).
    expect(readCollect({ office: { hour: 'compline', side: 3 }, rule: ['Limit Oratio'], sections })).toBe(
      'v. Laudes.',
    );
  });

  test('[Oratio Matutinum] : à Matines seulement, avant [Oratio 2]', () => {
    const sections = { Oratio: 'v. Communis.', 'Oratio 2': 'v. Laudes.', 'Oratio Matutinum': 'v. Matutina.' };
    expect(readCollect({ office: { hour: 'matins' }, sections })).toBe('v. Matutina.');
    expect(readCollect({ sections })).toBe('v. Laudes.');
  });

  const sundays = [
    ...officeSections('Tempora/Pent06-0', {
      Oratio: 'v. Dominica sexta.',
      'Oratio 3': 'v. Dominica tertia.',
    }),
    ...officeSections('Tempora/Epi1-0a', {
      Oratio: 'v. Dominica Epiphaniæ.',
      OratioW: 'v. Hebdomadæ dominicæ.',
    }),
    ...officeSections('Tempora/Epi1-0', { Oratio: 'v. Sacra Familia.' }),
  ];

  test('Quatre-Temps de septembre : la phrase nomme la semaine du mois, où l’oraison se lit', () => {
    const context = createOrationContext({
      date: '2026-09-23',
      office: { file: 'Tempora/Pent17-3', week: 'Pent17', monthWeek: '093-3', dayOfWeek: 3, rank: 4.9 },
      sections: { Oratio: 'v. Numquam.' },
      texts: officeSections('Tempora/093-3', { Oratio: 'v. Mensis.' }),
    });
    expect(readParts(context).oration?.[0]).toContain('v. Mensis.');
    expect(listOrationRules(context)).toEqual([['own-collect', 'Tempora/093-3']]);
  });

  test('« Oratio Dominica » : l’oraison du dimanche, même si l’office en a une', () => {
    const context = createOrationContext({
      rule: ['Oratio Dominica'],
      sections: { Oratio: 'v. Propria.' },
      texts: sundays,
    });
    expect(readParts(context).oration?.[0]).toContain('v. Dominica sexta.');
    expect(listOrationRules(context)).toEqual([['sunday-collect', 'Tempora/Pent06-0']]);
  });

  test('après l’Épiphanie : « Infra octavam » ne vaut que dans la semaine Epi1 ; Epi1 et Nat lisent Epi1-0a', () => {
    const read = (week: 'Epi1' | 'Nat09' | 'Epi2', rule: string) =>
      readCollect({ office: { week }, rule: [rule], sections: { Oratio: 'v. Propria.' }, texts: sundays });
    expect(read('Epi1', 'Infra octavam Epiphaniæ Domini')).toBe('v. Dominica Epiphaniæ.');
    expect(read('Nat09', 'Infra octavam Epiphaniæ Domini')).toBe('v. Propria.');
    expect(read('Nat09', 'Oratio Dominica')).toBe('v. Dominica Epiphaniæ.');
    expect(read('Epi2', 'Infra octavam Epiphaniæ Domini')).toBe('v. Propria.');
  });

  test('[OratioW] : féries sous le rang 5 ; ni le dimanche, ni une IIe classe', () => {
    const read = (dayOfWeek: 0 | 2, rank: number) =>
      readCollect({
        office: { dayOfWeek, rank },
        sections: { Oratio: 'v. Festi.', OratioW: 'v. Dominicæ.' },
      });
    expect(read(2, 1)).toBe('v. Dominicæ.');
    expect(read(0, 1)).toBe('v. Festi.');
    expect(read(2, 5)).toBe('v. Festi.');
  });

  test('le commun, du côté de l’heure, de l’autre, puis [Oratio]', () => {
    const read = (side: 1 | 3, sections: Readonly<Record<string, string>>) =>
      readCollect({
        office: { hour: 'vespers', side },
        commune: 'Commune/C9',
        sections: { 'Oratio 2': 'v. Laudes.' },
        texts: officeSections('Commune/C9', sections),
      });
    const all = { Oratio: 'v. Communis.', 'Oratio 1': 'v. Prima.', 'Oratio 3': 'v. Tertia.' };
    expect(read(3, all)).toBe('v. Tertia.');
    expect(read(1, all)).toBe('v. Prima.');
    expect(read(3, { Oratio: 'v. Communis.', 'Oratio 1': 'v. Prima.' })).toBe('v. Prima.');
    expect(read(3, { Oratio: 'v. Communis.' })).toBe('v. Communis.');
    // Commun sans oraison : celle de Laudes de l'office.
    expect(read(3, { Hymnus: 'v. Hymnus.' })).toBe('v. Laudes.');
  });

  test('commun, ou fête que l’office reprend : la règle le dit, avec son fichier', () => {
    const listRules = (file: string) => {
      const texts = officeSections(file, { Oratio: 'v. Communis.' });
      const context = createOrationContext({ commune: file, texts });
      readParts(context);
      return listOrationRules(context);
    };
    expect(listRules('Commune/C9')).toEqual([['common-collect', 'Commune/C9']]);
    expect(listRules('Sancti/12-25')).toEqual([['cited-office-collect', 'Sancti/12-25']]);
    expect(listRules('Tempora/Pasc7-0')).toEqual([['cited-office-collect', 'Tempora/Pasc7-0']]);
  });

  test('sans oraison de son côté ni commun : les autres côtés de l’office', () => {
    const lauds = (sections: Readonly<Record<string, string>>) => readCollect({ sections });
    expect(lauds({ 'Oratio 1': 'v. Prima.', 'Oratio 3': 'v. Tertia.' })).toBe('v. Tertia.');
    expect(lauds({ 'Oratio 1': 'v. Prima.' })).toBe('v. Prima.');
    const vespers = (sections: Readonly<Record<string, string>>) =>
      readCollect({ office: { hour: 'vespers', side: 3 }, sections });
    expect(vespers({ 'Oratio 1': 'v. Prima.', 'Oratio 2': 'v. Laudes.' })).toBe('v. Laudes.');
    expect(vespers({ 'Oratio 1': 'v. Prima.' })).toBe('v. Prima.');
  });

  test('férie sans oraison : celle du dimanche qui précède, [Oratio] puis [Oratio 2] (n. 171)', () => {
    const read = (sections: Readonly<Record<string, string>>, file = 'Tempora/Pent04-2') => {
      const context = createOrationContext({
        office: { file, week: 'Pent04' },
        texts: officeSections('Tempora/Pent04-0', sections),
      });
      return [readParts(context).oration?.[0]?.split('\n').at(-1), listOrationRules(context)];
    };
    const rules = [['sunday-collect', 'Tempora/Pent04-0']];
    expect(read({ Oratio: 'v. Dominica.', 'Oratio 2': 'v. Laudes.' })).toEqual(['v. Dominica.', rules]);
    expect(read({ 'Oratio 2': 'v. Laudes.' })).toEqual(['v. Laudes.', rules]);
    // Un saint ne prend pas l'oraison du dimanche ; rien trouvé : une absence.
    expect(read({ Oratio: 'v. Dominica.' }, 'Sancti/07-08')).toEqual(['<Sancti/07-08 [Oratio]>', []]);
    expect(read({})).toEqual(['<Tempora/Pent04-2 [Oratio]>', []]);
  });

  test('férie d’août à novembre : l’oraison du dimanche vient de sa semaine, non du mois', () => {
    const texts = [
      ...officeSections('Tempora/Pent13-0', { Oratio: 'v. Dominica post Pentecosten.' }),
      ...officeSections('Tempora/083-2', { Lectio1: 'v. Lectio mensis.' }),
    ];
    const office = { file: 'Tempora/Pent13-2', week: 'Pent13' } as const;
    expect(readCollect({ date: '2026-08-25', office, texts })).toBe('v. Dominica post Pentecosten.');
  });
});

describe('nom du saint', () => {
  const named = (sections: Readonly<Record<string, string>>) =>
    readCollect({
      commune: 'Commune/C9',
      sections,
      texts: officeSections('Commune/C9', { Oratio: 'v. Beáti N. festum.' }),
    });

  test('« N. » de l’oraison du commun : le [Name] de l’office ; sans lui, « N. » reste', () => {
    expect(named({ Name: 'Ficti\n' })).toBe('v. Beáti Ficti festum.');
    expect(named({ Name: 'Ant=Ficte\nOratio=Ficti\n' })).toBe('v. Beáti Ficti festum.');
    expect(named({})).toBe('v. Beáti N. festum.');
  });

  test('férie sans oraison : le [Name] du dimanche dont elle prend l’oraison, non celui de l’office', () => {
    const texts = officeSections('Tempora/Pent04-0', { Oratio: 'v. Festum N. fictum.', Name: 'Dominicum' });
    const office = { file: 'Tempora/Pent04-2', week: 'Pent04' } as const;
    expect(readCollect({ office, sections: { Name: 'Feriale' }, texts })).toBe('v. Festum Dominicum fictum.');
  });
});

describe('sources (ADR 0010, 3.2, point 6)', () => {
  const WORD = 'Psalterium/Common/Translate [Oremus]';
  const read = (given: TestHour, hasPreces = false) =>
    listSources(createOrationContext(given), { hasPreces }).oration?.[0];

  test('salut sans source, « Orémus » de la base, oraison ; après les prières, l’avis de DO', () => {
    const given = { sections: { Oratio: COLLECT } };
    expect(read(given)).toEqual([[], [WORD], ['Sancti/07-07 [Oratio]']]);
    expect(read(given, true)).toEqual([
      ['Psalterium/Common/Prayers [Dominus]'],
      [WORD],
      ['Sancti/07-07 [Oratio]'],
    ]);
  });

  test('oraison du commun : sa section, puis le [Name] de l’office si le nom a servi', () => {
    const readCommon = (Oratio: string) =>
      read({
        commune: 'Commune/C9',
        sections: { Name: 'Ficti' },
        texts: officeSections('Commune/C9', { Oratio }),
      })?.[2];
    expect(readCommon('v. Beáti N. festum.')).toEqual(['Commune/C9 [Oratio]', 'Sancti/07-07 [Name]']);
    expect(readCommon('v. Communis.')).toEqual(['Commune/C9 [Oratio]']);
  });
});

describe('S. Pierre et S. Paul (n. 110)', () => {
  const Oratio = 'v. Petri.\n$Qui vivis\n_\n!Commemoratio Pauli Ap.\nv. Pauli.\n$Per Dominum';
  const rule = ['Sub unica concl'];

  test('Laudes et Vêpres : les deux oraisons, sous la conclusion de la seconde', () => {
    for (const hour of ['lauds', 'vespers'] as const) {
      const context = createOrationContext({ office: { hour }, rule, sections: { Oratio } });
      expect(readParts(context).oration?.[0], hour).toMatch(
        /\nv\. Petri\.\n_\n!Commemoratio Pauli Ap\.\nv\. Pauli\.\n\$Per Dominum$/u,
      );
      expect(listOrationRules(context).map(([id]) => id)).toContain('joined-apostle');
    }
  });

  test('autres heures : la première seule, avec sa conclusion', () => {
    for (const hour of ['matins', 'terce', 'sext', 'none'] as const) {
      const context = createOrationContext({ office: { hour }, rule, sections: { Oratio } });
      expect(readParts(context).oration?.[0], hour).toMatch(/\nv\. Petri\.\n\$Qui vivis$/u);
      expect(listOrationRules(context).map(([id]) => id)).toContain('joined-apostle-at-major-hours');
    }
  });

  test('sans la règle, chaque oraison garde sa conclusion', () => {
    expect(readCollect({ sections: { Oratio } })).toBe(Oratio);
  });
});
