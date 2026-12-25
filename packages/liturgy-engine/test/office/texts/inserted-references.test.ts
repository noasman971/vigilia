// Renvois d'une mémoire écrite dans un office (phase 5, lot L4 ; `getrefs`) : une ligne par genre de renvoi et par
// étape de la recherche. Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { expandInsertedReferences } from '../../../src/office/texts/inserted-references.ts';
import type { OfficeSide } from '../../../src/office/office-types.ts';
import { readOfficeText } from '../../../src/office/texts/office-texts.ts';
import type { OfficeTextDay } from '../../../src/office/texts/office-day.ts';
import type { TestHeader } from '../../support/calendar-data.ts';
import { createTestOfficeTexts, officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

/** Développe la section [Commemoratio] de l'office. */
function expand(
  commemoration: string,
  headers: readonly TestHeader[],
  options: { readonly side?: OfficeSide; readonly day?: Partial<OfficeTextDay>; readonly said?: string } = {},
) {
  const own = officeSections(TEST_OFFICE_FILE, { Commemoratio: commemoration });
  const texts = createTestOfficeTexts([...own, ...headers], options.day);
  const inserted = readOfficeText(texts, texts.winner, 'Commemoratio')!;
  return expandInsertedReferences(texts, inserted, options.side ?? 2, options.said);
}

const memorial = {
  Officium: 'S. Ficti Confessoris',
  Rank: 'S. Ficti Confessoris;;Simplex;;1.1;;vide C4',
  'Ant 2': 'Textus * antiphonae.',
  'Versum 2': 'V. Textus.\nR. Alius.',
  Oratio: 'Textus orationis.\n$Per Dominum',
};

describe('expandInsertedReferences (getrefs)', () => {
  it('sans renvoi : le texte tel quel', () => {
    const result = expand('!Commemoratio S. Ficti\nTextus', []);
    expect(result.text).toBe('!Commemoratio S. Ficti\nTextus\n');
    expect(result.sources).toHaveLength(1);
  });

  it("« Oratio » : titre, antienne sans astérisque, verset, $Oremus et oraison ; l'office, puis chaque source", () => {
    const result = expand('@Sancti/07-08:Oratio', officeSections('Sancti/07-08', memorial));
    expect(result.text).toBe(
      [
        '!Commemoratio S. Ficti Confessoris',
        'Ant. Textus antiphonae.',
        '_',
        'V. Textus.',
        'R. Alius.',
        '_',
        '$Oremus',
        'Textus orationis.',
        '$Per Dominum',
        '_',
        '',
      ].join('\n'),
    );
    expect(result.sources.map(({ file, section }) => `${file} ${section}`)).toEqual([
      `${TEST_OFFICE_FILE} Commemoratio`,
      'Sancti/07-08 Officium',
      'Sancti/07-08 Ant 2',
      'Sancti/07-08 Versum 2',
      'Sancti/07-08 Oratio',
    ]);
  });

  it('titre écrit avant le renvoi et $Oremus déjà là : gardés, pas doublés', () => {
    const headers = officeSections('Sancti/07-08', { ...memorial, Oratio: '$Oremus\nTextus.' });
    const { text, sources } = expand('!Commemoratio alia\n@Sancti/07-08:Oratio', headers);
    expect(text.startsWith('!Commemoratio alia\nAnt. ')).toBe(true);
    expect(text.match(/\$Oremus/g)).toHaveLength(1);
    expect(sources.map(({ section }) => section)).not.toContain('Officium');
  });

  it("le côté vient de l'heure ; ce qui manque vient du commun, puis du commun de ce commun", () => {
    const headers = [
      ...officeSections('Sancti/07-08', { ...memorial, 'Ant 3': 'Textus vesperarum.' }),
      ...officeSections('Commune/C4', { Rank: ';;;;;;vide C5', 'Versum 1': 'V. Primus.\nR. Alius.' }),
      ...officeSections('Commune/C5', { 'Versum 3': 'V. Tertius.\nR. Alius.' }),
    ];
    const { text } = expand('@Sancti/07-08:Oratio', headers, { side: 3 });
    expect(text).toContain('Ant. Textus vesperarum.\n_\nV. Tertius.\n');
  });

  it('office du temps : le psautier en dernier ; ailleurs, une marque', () => {
    const psalter = officeSections('Psalterium/Special/Major Special', {
      'Feria Ant 2': 'Textus psalterii.',
      'Feria Versum 2': 'V. Textus.\nR. Alius.',
    });
    const temporal = officeSections('Tempora/Pent06-2', { Officium: 'Feria', Oratio: 'Textus.' });
    expect(expand('@Tempora/Pent06-2:Oratio', [...psalter, ...temporal]).text).toContain(
      'Ant. Textus psalterii.\n_\nV. Textus.\n',
    );
    const saint = officeSections('Sancti/07-08', { Oratio: 'Textus.' });
    expect(expand('@Sancti/07-08:Oratio', [...psalter, ...saint]).text).toContain(
      'Ant. ⟦manquant Sancti/07-08:Ant 2⟧\n_\n⟦manquant Sancti/07-08:Versum 2⟧\n',
    );
    expect(expand('@Sancti/07-09:Oratio', []).text).toContain('$Oremus\n⟦manquant Sancti/07-09:Oratio⟧\n');
  });

  it('substitutions sur les trois parties, « proper » sans oraison, « N. » par le nom du saint', () => {
    const headers = officeSections('Sancti/07-08', {
      ...memorial,
      Oratio: 'Textus N. fictus.',
      Name: 'Fictum',
    });
    const named = expand('@Sancti/07-08:Oratio', headers);
    expect(named.text).toContain('$Oremus\nTextus Fictum fictus.\n');
    expect(named.sources.slice(-2).map(({ section }) => section)).toEqual(['Oratio', 'Name']);
    const substituted = expand('@Sancti/07-08:Oratio:s/Textus/Novus/', headers).text;
    expect(substituted).toContain('Ant. Novus antiphonae.\n_\nV. Novus.\n');
    expect(substituted).toContain('\nNovus Fictum fictus.\n');
    const proper = expand('@Sancti/07-08:Oratio proper', headers).text;
    expect(proper).not.toContain('$Oremus');
    expect(proper).toContain('R. Alius.\n');
  });

  it("« N. » sans [Name] dans l'office cité : gardé, jamais le nom de l'office du jour", () => {
    const headers = [
      ...officeSections('Sancti/07-08', { ...memorial, Oratio: 'Textus N. fictus.' }),
      ...officeSections(TEST_OFFICE_FILE, { Name: 'Alium' }),
    ];
    expect(expand('@Sancti/07-08:Oratio', headers).text).toContain('$Oremus\nTextus N. fictus.\n');
  });

  it("« Oratio Gregem » : l'oraison ordinaire du fichier", () => {
    const headers = officeSections('Sancti/07-08', memorial);
    expect(expand('@Sancti/07-08:Oratio Gregem', headers).text).toContain('$Oremus\nTextus orationis.\n');
  });

  it('temps pascal : C2 devient C2p, et l’alléluia est ajouté', () => {
    const headers = [
      ...officeSections('Commune/C2p', { ...memorial, 'Ant 2': 'Textus paschalis.' }),
      ...officeSections('Psalterium/Common/Prayers', { Alleluia: 'v. Allelúja.' }),
    ];
    const { text } = expand('@Commune/C2:Oratio', headers, { day: { week: 'Pasc2' } });
    const other = officeSections('Commune/C3p', { ...memorial, Oratio: 'Textus paschalis.' });
    expect(expand('@Commune/C3:Oratio', other, { day: { week: 'Pasc2' } }).text).toContain(
      'Textus paschalis.',
    );
    expect(text).toContain(
      'Ant. Textus paschalis, allelúja.\n_\nV. Textus, allelúja.\nR. Alius, allelúja.\n_\n',
    );
  });

  it('temps pascal : le commun de l’office cité, sous sa forme pascale', () => {
    const headers = [
      ...officeSections('Sancti/07-08', { Rank: 'Titulus;;Simplex;;1.1;;vide C2a', Oratio: 'Textus.' }),
      ...officeSections('Commune/C2a', { 'Ant 2': 'Textus communis.' }),
      ...officeSections('Commune/C2ap', { 'Ant 2': 'Textus paschalis.' }),
    ];
    expect(expand('@Sancti/07-08:Oratio', headers, { day: { week: 'Pasc2' } }).text).toContain(
      'Ant. Textus paschalis.',
    );
    expect(expand('@Sancti/07-08:Oratio', headers).text).toContain('Ant. Textus communis.');
    // Hors de C1, C2, C3 : le commun écrit.
    const confessor = [
      ...officeSections('Sancti/07-08', { Rank: 'Titulus;;Simplex;;1.1;;vide C4', Oratio: 'Textus.' }),
      ...officeSections('Commune/C4', { 'Ant 2': 'Textus communis.' }),
    ];
    expect(expand('@Sancti/07-08:Oratio', confessor, { day: { week: 'Pasc2' } }).text).toContain(
      'Ant. Textus communis.',
    );
  });

  describe('« Commemoratio » et « Octava »', () => {
    const octave = officeSections('Sancti/07-06', {
      'Octava 2': '!Commemoratio Octavae fictae\nTextus octavae',
    });

    it.each([
      [{ Octava: 'Sine latere', 'Octava 2': 'Laudes' }, 2, 'Sine latere\n_\n'],
      [{ 'Octava 2': 'Laudes', 'Octava 1': 'Vesperae' }, 2, 'Laudes\n_\n'],
      [{ 'Octava 1': 'Vesperae' }, 2, 'Vesperae\n_\n'],
      [{ 'Octava 2': 'Laudes' }, 3, 'Laudes\n_\n'],
      [{}, 1, '⟦manquant Sancti/07-06:Octava 1⟧\n_\n'],
    ] as const)('%o, côté %i → %j', (sections, side, expected) => {
      expect(expand('@Sancti/07-06:Octava', officeSections('Sancti/07-06', sections), { side }).text).toBe(
        expected,
      );
    });

    it("une octave dite deux fois à la même heure ne l'est qu'une", () => {
      const once = expand('@Sancti/07-06:Octava', octave);
      expect(once.text).toBe('!Commemoratio Octavae fictae\nTextus octavae\n_\n');
      const again = expand('!Titulus\n@Sancti/07-06:Octava', octave, { said: once.saidOctaves });
      expect(again.text).toBe('!Titulus\n');
    });

    it("les octaves dites s'ajoutent à celles d'avant", () => {
      const { saidOctaves } = expand('@Sancti/07-06:Octava', octave, { said: ' Alia' });
      expect(saidOctaves).toBe(' Alia Octavae fictae');
    });
  });

  it('autre section : son texte, séparé de ce qui l’entoure ; plusieurs renvois de suite', () => {
    const headers = officeSections('Sancti/07-08', { Lectio9: 'Textus nonus', Lectio8: 'Textus octavus' });
    expect(expand('!Titulus\n@Sancti/07-08:Lectio8', headers).text).toBe('!Titulus\n_\nTextus octavus\n');
    // Espace de fin de la section : ôté (`or` l. 980).
    expect(expand('@Sancti/07-08:Lectio8 ', headers).text).toBe('Textus octavus\n');
    expect(expand('@Sancti/07-08:Lectio8\n@Sancti/07-08:Lectio9', headers).text).toBe(
      'Textus octavus\n_\nTextus nonus\n',
    );
  });

  // Valeurs relevées dans DO le 25 décembre 2026 : `getrefs` exécuté sur des fichiers de remplissage, à Laudes.
  describe('section vidée par ses conditions', () => {
    const EMPTIED = '(ad Vespera)\nTextus vesperarum';
    const rank = (common: string) => `Titulus;;Simplex;;1.1;;vide ${common}`;
    const common = officeSections('Commune/C4', { ...memorial, Rank: ';;;;;;', Oratio: 'Textus communis.' });
    const second = officeSections('Commune/C5', { Rank: rank('C4'), 'Ant 2': EMPTIED, 'Versum 2': EMPTIED });
    const psalter = officeSections('Psalterium/Special/Major Special', {
      'Feria Ant 2': 'Textus psalterii.',
      'Feria Versum 2': 'V. Psalterium.',
    });

    it('oraison : la recherche s’y arrête, dans l’office cité comme dans son commun', () => {
      const own = officeSections('Sancti/07-08', { Rank: rank('C4'), Oratio: EMPTIED });
      const { text } = expand('@Sancti/07-08:Oratio', [...own, ...common]);
      expect(text).toMatch(/\n_\n\$Oremus\n_\n$/);
      const emptiedCommon = officeSections('Commune/C5', { Rank: rank('C4'), Oratio: EMPTIED });
      const cited = officeSections('Sancti/07-08', { Rank: rank('C5') });
      expect(expand('@Sancti/07-08:Oratio', [...cited, ...emptiedCommon, ...common]).text).toMatch(
        /\n_\n\$Oremus\n_\n$/,
      );
    });

    it('antienne et verset : l’office cité vidé laisse lire son commun', () => {
      const own = officeSections('Sancti/07-08', {
        Rank: rank('C4'),
        'Ant 2': EMPTIED,
        'Versum 2': EMPTIED,
      });
      expect(expand('@Sancti/07-08:Oratio', [...own, ...common]).text).toContain(
        'Ant. Textus antiphonae.\n_\nV. Textus.\nR. Alius.\n_\n',
      );
    });

    it('antienne et verset : le commun vidé cache le commun suivant, pas le psautier', () => {
      const cited = (file: string) => officeSections(file, { Rank: rank('C5'), Oratio: 'Textus.' });
      const rest = [...second, ...common, ...psalter];
      expect(expand('@Sancti/07-08:Oratio', [...cited('Sancti/07-08'), ...rest]).text).toContain(
        'Ant. ⟦manquant Sancti/07-08:Ant 2⟧\n_\n⟦manquant Sancti/07-08:Versum 2⟧\n_\n',
      );
      expect(expand('@Tempora/Pent06-2:Oratio', [...cited('Tempora/Pent06-2'), ...rest]).text).toContain(
        'Ant. Textus psalterii.\n_\nV. Psalterium.\n_\n',
      );
    });

    it.each([
      ['Commemoratio', { Commemoratio: EMPTIED, 'Commemoratio 2': 'Alius' }, '!Titulus\n\n_\n'],
      ['Octava', { 'Octava 2': EMPTIED, 'Octava 1': 'Alius' }, '!Titulus\n\n_\n'],
      ['Lectio9', { Lectio9: EMPTIED }, '!Titulus\n_\n\n'],
    ] as const)('[%s] : ni la section suivante, ni la marque d’absence', (section, sections, expected) => {
      const headers = officeSections('Sancti/07-08', sections);
      expect(expand(`!Titulus\n@Sancti/07-08:${section}`, headers).text).toBe(expected);
    });

    it('[Name] : « N. » reste, sans le nom de l’office du jour', () => {
      const headers = [
        ...officeSections('Sancti/07-08', { ...memorial, Name: EMPTIED, Oratio: 'Textus N. fictus.' }),
        ...officeSections(TEST_OFFICE_FILE, { Name: 'Alium' }),
      ];
      expect(expand('@Sancti/07-08:Oratio', headers).text).toContain('$Oremus\nTextus N. fictus.\n');
    });
  });

  it('un renvoi qui se rend lui-même s’arrête', () => {
    const headers = officeSections('Sancti/07-08', {
      'Commemoratio 2': 'Textus\n@Sancti/07-08:Commemoratio',
    });
    expect(expand('@Sancti/07-08:Commemoratio', headers).text).toContain('Textus\n');
  });
});
