// Script des petites heures : les lignes que DO aurait avant de les développer, par heure et par titre du gabarit.
import { describe, expect, test } from 'vitest';
import type { HourScriptItem, HourSectionContent } from '../../../src/office/hour-provider.ts';
import { MINOR_HOURS_PROVIDERS, buildChapterParts } from '../../../src/office/minor-hours/providers.ts';
import {
  buildPsalmodyScript,
  createScriptText,
  formatPsalmCall,
} from '../../../src/office/minor-hours/script-parts.ts';
import type { PsalmAntiphon } from '../../../src/office/office-types.ts';
import { createTestMinorHour } from '../../support/minor-hours.ts';
import { officeSections } from '../../support/office-texts.ts';

const readItems = (items: readonly HourScriptItem[]) =>
  items.map((item) => {
    if (item.kind === 'script') return item.text;
    if (item.kind === 'call') return item.token;
    return item.kind === 'absence' ? `<${item.section}>` : `<${item.reason}>`;
  });

/** Parties d'une section, et leurs lignes. */
const readSection = ({ parts }: HourSectionContent) =>
  parts.map(({ key, blocks }) => [key, ...blocks.flatMap(({ items }) => readItems(items))]);

const wholePsalm = (number: number) => ({ number, from: null, to: null });
const say = (text: string): PsalmAntiphon => ({ kind: 'said', text, sources: [] });

describe('psalmodie', () => {
  test('appel d’un psaume : versets, lettres, « - » devant un psaume que suit un autre', () => {
    const verses = { number: 144, from: { verse: 13, letter: 'b' }, to: { verse: 21, letter: null } };
    expect(formatPsalmCall(wholePsalm(4), true)).toBe('&psalm(4)');
    expect(formatPsalmCall(wholePsalm(4), false)).toBe('&psalm(-4)');
    expect(formatPsalmCall(verses, false)).toBe("&psalm(-144,'13b',21)");
  });

  test('antienne, psaumes, puis antienne sans l’astérisque de l’intonation', () => {
    const assignment = {
      antiphon: say('Ficta * una * duae.'),
      psalms: [4, 90].map(wholePsalm),
      psalmSources: [],
    };
    expect(readItems(buildPsalmodyScript(assignment))).toEqual([
      'Ant. Ficta * una * duae.',
      '&psalm(-4)\n',
      '&psalm(90)',
      'Ant. Ficta una * duae.',
    ]);
  });

  test('antienne d’après différente : telle que la base l’écrit', () => {
    const assignment = { antiphon: say('Prima * ficta.'), psalms: [wholePsalm(233)], psalmSources: [] };
    expect(readItems(buildPsalmodyScript(assignment, say('Altera * ficta.')))).toEqual([
      'Ant. Prima * ficta.',
      '&psalm(233)',
      'Ant. Altera * ficta.',
    ]);
  });

  test('sans antienne : les psaumes seuls ; antienne absente : l’absence, avant et après', () => {
    const build = (antiphon: PsalmAntiphon) =>
      readItems(buildPsalmodyScript({ antiphon, psalms: [wholePsalm(4)], psalmSources: [] }));
    expect(build({ kind: 'none', reason: 'rule' })).toEqual(['&psalm(4)']);
    expect(build({ kind: 'absence', file: 'Fictus', section: 'Ant' })).toEqual([
      '<Ant>',
      '&psalm(4)',
      '<Ant>',
    ]);
  });
});

describe('table des petites heures', () => {
  test('heures et titres du lot', () => {
    const titles = Object.entries(MINOR_HOURS_PROVIDERS).map(([hour, sections]) => [
      hour,
      Object.keys(sections),
    ]);
    const littleHour = ['Hymnus', 'Psalmi', 'Capitulum Responsorium Versus'];
    expect(titles).toEqual([
      ['prime', ['Hymnus', 'Psalmi']],
      ['terce', littleHour],
      ['sext', littleHour],
      ['none', littleHour],
    ]);
  });

  test('chaque fournisseur lit son heure', () => {
    const psalms = (['terce', 'sext', 'none'] as const).map(
      (hour) => readSection(MINOR_HOURS_PROVIDERS[hour].Psalmi(createTestMinorHour({ hour })))[0]?.[1],
    );
    expect(psalms).toEqual([
      'Ant. Antiphona Tertia 2 * ficta.',
      'Ant. Antiphona Sexta 2 * ficta.',
      'Ant. Antiphona Nona 2 * ficta.',
    ]);
    expect(readSection(MINOR_HOURS_PROVIDERS.prime.Hymnus(createTestMinorHour({ hour: 'prime' })))).toEqual([
      ['hymn', '<Hymnus Prima>'],
    ]);
  });

  test('Prime : ses propres psaumes et leur antienne', () => {
    const context = createTestMinorHour({ hour: 'prime' });
    expect(readSection(MINOR_HOURS_PROVIDERS.prime.Psalmi(context))).toEqual([
      [
        'psalmody',
        'Ant. Antiphona Prima 2 * ficta.',
        '&psalm(-21)\n',
        '&psalm(22)',
        'Ant. Antiphona Prima 2 ficta.',
      ],
    ]);
  });

  test('chaque petite heure lit son hymne et son capitule', () => {
    const texts = ['Tertia', 'Sexta', 'Nona'].flatMap((name) => [
      [`Hymnus ${name}`, `Hymnus ${name} ficta.`],
      [`Feria ${name}`, `!Fict 1:1\nCapitulum ${name}.`],
    ]);
    const headers = officeSections(
      'Psalterium/Special/Minor Special',
      Object.fromEntries(texts) as Record<string, string>,
    );
    const read = (['terce', 'sext', 'none'] as const).map((hour) => {
      const context = createTestMinorHour({ hour, headers, day: { title: 'Feria ficta' } });
      const table = MINOR_HOURS_PROVIDERS[hour];
      return [table.Hymnus, table['Capitulum Responsorium Versus']].map(
        (provide) => readSection(provide(context))[0]?.[1],
      );
    });
    expect(read).toEqual([
      ['v. Hymnus Tertia ficta.', '!Fict 1:1\nv. Capitulum Tertia.\n$Deo gratias'],
      ['v. Hymnus Sexta ficta.', '!Fict 1:1\nv. Capitulum Sexta.\n$Deo gratias'],
      ['v. Hymnus Nona ficta.', '!Fict 1:1\nv. Capitulum Nona.\n$Deo gratias'],
    ]);
  });

  test('psautier absent : la partie dit son absence', () => {
    const context = createTestMinorHour({ psalter: [] });
    expect(readSection(MINOR_HOURS_PROVIDERS.terce.Psalmi(context))).toEqual([['psalmody', '<Tertia>']]);
  });

  test('capitule, répons bref et verset, séparés par « _ »', () => {
    const headers = officeSections('Psalterium/Special/Minor Special', {
      'Feria Sexta': '!Fict 1:1\nTextus.',
      'Responsory breve Feria Sexta': 'R.br. Ficta * Pars.',
      'Versum Feria Sexta': 'V. Unus.\nR. Alter.',
    });
    const context = createTestMinorHour({ hour: 'sext', headers, day: { title: 'Feria ficta' } });
    expect(readSection(MINOR_HOURS_PROVIDERS.sext['Capitulum Responsorium Versus'](context))).toEqual([
      ['chapter', '!Fict 1:1\nv. Textus.\n$Deo gratias'],
      ['short-responsory', '_\nR.br. Ficta * Pars.'],
      ['versicle', '_\nV. Unus.\nR. Alter.'],
    ]);
  });

  test('répons absent : sa partie reste, et dit l’absence', () => {
    const text = { text: 'V. Unus.', sources: [] };
    const responsory = { kind: 'absence', file: 'Fictus', section: 'Responsory Breve Tertia' } as const;
    const parts = buildChapterParts(text, { responsory, versicle: text });
    expect(parts.map(({ key }) => key)).toEqual(['chapter', 'short-responsory', 'versicle']);
    expect(parts[1]).toMatchObject({ blocks: [{ items: [responsory] }] });
  });

  test('parenthèses d’un texte et d’une antienne : dites, jamais une rubrique', () => {
    const chapter = createScriptText({ text: 'v. Quam ficta (inquit) dicta.', sources: [] });
    const [opening, , closing] = buildPsalmodyScript({
      antiphon: say('Ficta * (ait Fictus) dicta.'),
      psalms: [wholePsalm(4)],
      psalmSources: [],
    });
    expect([chapter, opening, closing]).toMatchObject(
      Array.from({ length: 3 }, () => ({ parentheses: 'said' })),
    );
  });

  test('une absence passe sans la ligne qui la précède', () => {
    const absence = { kind: 'absence', file: 'Fictus', section: 'Versum' } as const;
    expect(createScriptText(absence, '_\n')).toEqual(absence);
  });
});
