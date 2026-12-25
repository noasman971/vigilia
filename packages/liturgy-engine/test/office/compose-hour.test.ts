// Heure composée (lot L8 ; `docs/office.md`, 2.1, 11.3 et 11.6), sans base : appels développés, « Allelúja » du temps,
// omissions et absences visibles, heure que l'office écrit en entier. Textes de remplissage ; le texte entier des heures
// du triduum et du 2 novembre est confronté à Divinum Officium par `test:oracle`.
import { describe, expect, it } from 'vitest';
import { composeHour } from '../../src/office/compose-hour.ts';
import { createPart, type HourScriptCall, type HourScriptItem } from '../../src/office/hour-provider.ts';
import { listScriptSections } from '../../src/office/hour-script-section.ts';
import { buildHourScript } from '../../src/office/hour-script.ts';
import type { ComposedHour, HourBlock, HourPart } from '../../src/office/office-types.ts';
import { officeSections, TEST_OFFICE_FILE } from '../support/office-texts.ts';
import { createTestHourContext, type TestHour } from '../support/hour-context.ts';
import { createTestProviders } from '../support/hour-providers.ts';
import { psalmFile } from '../support/office-prayers.ts';

const compose = (given: TestHour, providers = createTestProviders().providers): ComposedHour =>
  composeHour(createTestHourContext(given), providers);

/** Texte de chaque morceau ; une absence ou une omission donne son genre. */
const listTexts = (blocks: readonly HourBlock[]): readonly string[] =>
  blocks.flatMap(({ items }) => items.map((item) => ('text' in item ? item.text : item.kind)));

/** « étiquette, partie, textes » de chaque partie. */
const outline = ({ parts }: ComposedHour) =>
  parts.map(({ title, key, blocks }) => [title, key, listTexts(blocks)]);

const partOf = ({ parts }: ComposedHour, key: HourPart['key']): HourPart | undefined =>
  parts.find((part) => part.key === key);

describe('composeHour : une heure du gabarit', () => {
  it('développe les appels à leur place ; l’étiquette va à la première partie', () => {
    const hour = compose({});
    expect(outline(hour)).toEqual([
      ['Incipit', 'opening', ['v. Allelúja.']],
      ['Psalmi', 'psalmody', ['Fictum : Psalmi.']],
      ['Capitulum Hymnus Versus', 'chapter', ['Fictum : Capitulum Hymnus Versus.']],
      ['Canticum: Benedictus', 'gospel-canticle', ['Fictum : Canticum: Benedictus.']],
      ['Preces Feriales', 'preces', ['Fictum : Preces Feriales.']],
      ['Oratio', 'oration', ['Fictum : Oratio.']],
      ['Conclusio', 'conclusion', ['V. Exauditio ficta.\nR. Clamor fictus.']],
    ]);
    expect(hour.parts.every(({ isAssembled }) => isAssembled)).toBe(true);
    expect(partOf(hour, 'opening')?.blocks[0]?.items[0]).toMatchObject({ kind: 'text', token: '&Alleluia' });
  });

  it('une antienne et son psaume, rendus par deux morceaux : la marque de reprise', () => {
    const context = createTestHourContext({ texts: [psalmFile(8, ['8:1 Primus * versus.'])] });
    const hour = composeHour(context, {
      lauds: {
        Psalmi: () => ({
          parts: [
            {
              key: 'psalmody',
              omission: null,
              blocks: [
                {
                  title: null,
                  items: [
                    { kind: 'script', text: 'Ant. Primus.', sources: [] },
                    { kind: 'script', text: '&psalm(8)', sources: [] },
                  ],
                },
              ],
            },
          ],
        }),
      },
    });
    const [antiphon, psalm] = listTexts(partOf(hour, 'psalmody')!.blocks);
    expect(antiphon).toBe('Ant. Primus. /:‡:/');
    expect(psalm).toContain('8:1 Primus * /:‡:/ versus.');
  });

  it('le récitant et les preces dites choisissent la salutation (CR n. 247)', () => {
    const [priest, lay, notice] = [
      'V. Salutatio ficta.\nR. Responsio ficta.',
      'V. Exauditio ficta.\nR. Clamor fictus.',
      '/:avis fictus:/',
    ];
    const greetings = (isPriest: boolean, hasPreces: boolean): readonly string[] => {
      const { providers } = createTestProviders({ 'Preces Feriales': { hasPreces } });
      const oration = createPart('oration', [{ kind: 'script', text: '&Dominus_vobiscum1', sources: [] }]);
      const lauds = { ...providers.lauds, Oratio: () => ({ parts: [oration] }) };
      const hour = compose({ isPriest }, { lauds });
      return (['oration', 'conclusion'] as const).flatMap((key) => listTexts(partOf(hour, key)!.blocks));
    };
    expect(greetings(true, false)).toEqual([priest, priest]);
    expect(greetings(true, true)).toEqual([priest, priest]);
    expect(greetings(false, false)).toEqual([lay, lay]);
    // Après les preces, l'oraison ne redit pas « Dómine, exáudi » ; la conclusion, si.
    expect(greetings(false, true)).toEqual([notice, lay]);
  });

  it('de la Septuagésime à Pâques, ôte l’« allelúja » d’un texte', () => {
    const given = (week: string): TestHour => ({
      rule: ['Special Conclusio'],
      sections: { Conclusio: 'V. Finis fictus, allelúja.' },
      office: { week },
    });
    expect(listTexts(partOf(compose(given('Quad3')), 'conclusion')!.blocks)).toEqual(['V. Finis fictus.']);
    expect(listTexts(partOf(compose(given('Pent06')), 'conclusion')!.blocks)).toEqual([
      'V. Finis fictus, allelúja.',
    ]);
  });

  describe('appel que son lot développe lui-même (« &lectio(1) »)', () => {
    const script = (text: string): HourScriptItem => ({ kind: 'script', text, sources: [] });
    const callLesson = (blocks: HourScriptCall['blocks']): HourScriptCall => ({
      kind: 'call',
      token: '&lectio(1)',
      blocks,
    });
    const readPsalmody = (items: readonly HourScriptItem[], title: string | null = 'Nocturnus') => {
      const part = { key: 'psalmody', omission: null, blocks: [{ title, items }] } as const;
      const providers = { lauds: { Psalmi: () => ({ parts: [part] }) } };
      const { isAssembled, blocks } = partOf(compose({}, providers), 'psalmody')!;
      const section = buildHourScript(createTestHourContext({}), providers).sections[1]!;
      return {
        isAssembled,
        blocks: blocks.map((block) => [block.title, ...listTexts([block])]),
        script: listScriptSections([section])[0]!.text,
      };
    };

    it('le script garde l’appel ; l’heure dit ses paragraphes à sa place, sous leurs titres', () => {
      const lesson = [
        { title: 'Lectio 1', items: [script('Lectio ficta.')] },
        { title: null, items: [script('R. Fictus.')] },
      ];
      const found = readPsalmody([script('V. Ante.'), callLesson(lesson), script('V. Post.')]);
      expect(found.isAssembled).toBe(true);
      expect(found.blocks).toEqual([
        ['Nocturnus', 'V. Ante.'],
        ['Lectio 1', 'Lectio ficta.'],
        [null, 'R. Fictus.'],
        [null, 'V. Post.'],
      ]);
      expect(found.script).toBe('!Nocturnus\nV. Ante.\n&lectio(1)\nV. Post.');
    });

    it('pas encore développé, ou un appel dans l’appel : la partie n’est pas assemblée, et le reste se dit', () => {
      const pending = readPsalmody([script('V. Ante.'), callLesson(null)]);
      expect(pending).toMatchObject({ isAssembled: false, blocks: [['Nocturnus', 'V. Ante.']] });
      const nested = readPsalmody([callLesson([{ title: 'Lectio 1', items: [callLesson(null)] }])]);
      expect(nested).toMatchObject({ isAssembled: false, blocks: [['Nocturnus'], ['Lectio 1']] });
    });

    it('premier d’un paragraphe sans titre : aucun paragraphe vide', () => {
      const lesson = [{ title: 'Lectio 1', items: [script('Lectio ficta.')] }];
      expect(readPsalmody([callLesson(lesson)], null).blocks).toEqual([['Lectio 1', 'Lectio ficta.']]);
    });
  });

  it('sans fournisseur, une partie « pas assemblée », vide et sans raison d’omission', () => {
    const hour = compose({}, {});
    expect(partOf(hour, 'gospel-canticle')).toEqual({
      key: 'gospel-canticle',
      title: 'Canticum: Benedictus',
      blocks: [],
      omission: null,
      isAssembled: false,
    });
    expect(partOf(hour, 'conclusion')?.isAssembled).toBe(true);
  });

  it('une partie omise garde son étiquette, sa raison et ses numéros du Code', () => {
    const hour = compose({ rule: ['Omit Incipit'] });
    expect(partOf(hour, 'opening')).toMatchObject({
      title: 'Incipit',
      blocks: [],
      isAssembled: true,
      omission: { kind: 'omission', reason: 'rule', codeNumbers: ['180'] },
    });
  });

  it('une section que l’office n’a pas est une absence', () => {
    const hour = compose({ rule: ['Special Conclusio'] });
    expect(partOf(hour, 'conclusion')?.blocks[0]?.items).toEqual([
      { kind: 'absence', file: TEST_OFFICE_FILE, section: 'Conclusio' },
    ]);
  });

  it('l’explication dit les règles suivies et les décisions consultées', () => {
    const { explanation, office } = compose({
      date: '2008-04-28',
      office: { week: 'Pasc5', dayOfWeek: 1, file: 'Tempora/Pasc5-1' },
      rule: ['Laudes Litania'],
    });
    expect(explanation.steps.map(({ ruleId }) => ruleId)).toContain('hour.april-rogation-litanies');
    expect(explanation.decisions.map(({ decisionId }) => decisionId)).toContain('aprilRogationLitanies');
    expect(office.file).toBe('Tempora/Pasc5-1');
  });
});

describe('composeHour : heure écrite en entier', () => {
  const prime = { office: { hour: 'prime' } } as const satisfies TestHour;

  it('dit son texte, sans rien du gabarit ni des fournisseurs', () => {
    const { providers, requests } = createTestProviders();
    const sections = { 'Special Prima': '!Prima ficta\n&Gloria\n\n#Oratio\nOratio ficta.\n#Finis fictus' };
    const hour = compose({ ...prime, sections }, providers);
    expect(outline(hour)).toEqual([
      [null, 'special', ['!Prima ficta', 'V. Gloria ficta.\nR. Sicut fictum.']],
      ['Oratio', 'special', ['Oratio ficta.']],
    ]);
    expect(requests).toEqual([]);
    expect(hour.explanation.steps.map(({ ruleId, parameters }) => [ruleId, parameters])).toContainEqual([
      'hour.whole-hour-written',
      { section: 'Special Prima' },
    ]);
  });

  it('le script garde ses appels « &special(…) » ; l’heure composée dit ce qu’ils nomment', () => {
    const sections = {
      'Special Prima': "Primum fictum.\n&special('Oratio mortuorum', 'Latin')\nUltimum fictum.",
      'Oratio mortuorum': 'Medium fictum.',
    };
    const context = createTestHourContext({ ...prime, sections });
    expect(listScriptSections(buildHourScript(context).sections)).toEqual([
      { label: '', text: sections['Special Prima'] },
    ]);
    const [part] = compose({ ...prime, sections }).parts;
    expect(listTexts(part!.blocks).join('\n')).toMatch(
      /^Primum fictum\.\nMedium fictum\.\n+Ultimum fictum\.$/u,
    );
  });

  it('un titre ouvert par la section appelée ouvre une partie', () => {
    const sections = {
      'Special Prima': "Primum fictum.\n&special('Oratio mortuorum', 'Latin')",
      'Oratio mortuorum': '#Oratio\nMedium fictum.',
    };
    expect(outline(compose({ ...prime, sections }))).toEqual([
      [null, 'special', ['Primum fictum.']],
      ['Oratio', 'special', ['Medium fictum.']],
    ]);
  });

  it('« #Martyrologium » demande la section du gabarit ; un nom inconnu est une absence', () => {
    const sections = {
      'Special Prima': "&special('#Martyrologium', 'Latin')\nMedium fictum.\n&special('Ignota', 'Latin')",
    };
    const given = { ...prime, sections, rule: ['ex C9;'] };
    expect(outline(compose(given))).toEqual([
      ['Martyrologium', 'martyrology', ['Fictum : Martyrologium.']],
      [null, 'special', ['Medium fictum.', 'absence']],
    ]);
    const [martyrology] = compose(given, {}).parts;
    expect(martyrology).toMatchObject({ key: 'martyrology', isAssembled: false });
  });

  it.each([
    ['lauds', 2, 'Special Laudes 2'],
    ['vespers', 1, 'Special Vespera 1'],
    ['vespers', 3, 'Special Vespera 3'],
    ['terce', 2, 'Special Tertia'],
    ['compline', 3, 'Special Completorium'],
  ] as const)('%s, côté %i : « %s »', (hour, side, section) => {
    const texts = officeSections('Ordinarium/Minor', { __preamble: '#Hymnus' });
    const given = (name: string): TestHour => ({
      office: { hour, side },
      sections: { [name]: 'Totum.' },
      texts,
    });
    expect(outline(compose(given(section)))).toEqual([[null, 'special', ['Totum.']]]);
    expect(outline(compose(given(`${section} 9`)))).not.toEqual([[null, 'special', ['Totum.']]]);
  });
});
