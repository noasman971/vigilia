// Heure composée (lot L8 ; `docs/office.md`, 2.1, 11.3 et 11.6), sans base : appels développés, « Allelúja » du temps,
// omissions et absences visibles, heure que l'office écrit en entier. Textes de remplissage ; le texte entier des heures
// du triduum et du 2 novembre est confronté à Divinum Officium par `test:oracle`.
import { describe, expect, it } from 'vitest';
import { composeHour } from '../../src/office/compose-hour.ts';
import {
  createOmittedPart,
  createPart,
  type HourProviders,
  type HourScriptCall,
  type HourScriptItem,
  type HourScriptPart,
  type HourSectionContent,
  type ProvidedSectionTitle,
} from '../../src/office/hour-provider.ts';
import { listScriptSections } from '../../src/office/hour-script-section.ts';
import { buildHourScript } from '../../src/office/hour-script.ts';
import type { ComposedHour, HourBlock, HourPart, HourTextSource } from '../../src/office/office-types.ts';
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

/** Laudes de remplissage, un titre rendu autrement. */
const laudsWith = (title: ProvidedSectionTitle, content: HourSectionContent): HourProviders => {
  const { providers } = createTestProviders();
  return { lauds: { ...providers.lauds, [title]: () => content } };
};

const scriptOf = (text: string, more: object = {}): HourScriptItem => ({
  kind: 'script',
  text,
  sources: [],
  ...more,
});

/** Morceaux d'une partie. */
const itemsOf = (hour: ComposedHour, key: HourPart['key']) =>
  partOf(hour, key)!.blocks.flatMap(({ items }) => items);

describe('composeHour : une heure du gabarit', () => {
  it('développe les appels à leur place, chaque section sous son étiquette', () => {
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

    it('premier d’un paragraphe sans titre, ou suivi de lignes vides : aucun paragraphe vide', () => {
      const lesson = [{ title: 'Lectio 1', items: [script('Lectio ficta.')] }];
      const said = ['Lectio 1', 'Lectio ficta.'];
      expect(readPsalmody([callLesson(lesson)], null).blocks).toEqual([said]);
      const gap = script('\n');
      expect(readPsalmody([callLesson(lesson), gap, callLesson(lesson), gap], null).blocks).toEqual([
        said,
        said,
      ]);
      const pending = readPsalmody([script('V. Ante.'), callLesson(null), gap]);
      expect(pending).toMatchObject({ isAssembled: false, blocks: [['Nocturnus', 'V. Ante.']] });
      // Le script, lui, garde les lignes vides de DO.
      expect(pending.script).toBe('!Nocturnus\nV. Ante.\n&lectio(1)\n\n');
    });

    it('rien que des appels qui attendent : la partie n’est pas assemblée, et n’est pas une omission', () => {
      const part = { key: 'psalmody', omission: null, blocks: [{ title: null, items: [callLesson(null)] }] };
      const hour = compose({}, laudsWith('Psalmi', { parts: [part as HourScriptPart] }));
      expect(partOf(hour, 'psalmody')).toMatchObject({ blocks: [], omission: null, isAssembled: false });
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

describe('composeHour : les parties d’un fournisseur', () => {
  it('une section à deux parties : l’étiquette sur la première seule, les lignes fixes à la fin de la dernière', () => {
    const parts = [
      createPart('nocturns', [scriptOf('Nocturnus fictus.')]),
      createPart('versicle', [scriptOf('V. Finis fictus.')]),
    ];
    const providers = { matins: { 'Psalmi cum lectionibus': () => ({ parts }) } };
    const texts = officeSections('Psalterium/Common/Rubricae', { Matutinum: '/:rubrica ficta:/' });
    const hour = compose({ office: { hour: 'matins' }, texts }, providers);
    expect(outline(hour).filter(([, key]) => key === 'nocturns' || key === 'versicle')).toEqual([
      ['Psalmi cum lectionibus', 'nocturns', ['Nocturnus fictus.']],
      [null, 'versicle', ['V. Finis fictus.', '/:rubrica ficta:/']],
    ]);
  });

  it('les lignes fixes ont leur propre partie après une omission, et après une partie pas assemblée', () => {
    const texts = officeSections('Psalterium/Common/Rubricae', { Matutinum: '/:rubrica ficta:/' });
    const given = { office: { hour: 'matins' }, texts } as const satisfies TestHour;
    const omitted = { parts: [createOmittedPart('nocturns', 'class')] };
    for (const providers of [{ matins: { 'Psalmi cum lectionibus': () => omitted } }, {}]) {
      const nocturns = compose(given, providers).parts.filter(({ key }) => key === 'nocturns');
      expect(nocturns.map(({ title, blocks }) => [title, listTexts(blocks)])).toEqual([
        ['Psalmi cum lectionibus', []],
        [null, ['/:rubrica ficta:/']],
      ]);
      expect(nocturns[1]).toMatchObject({ isAssembled: true, omission: null });
    }
  });

  it('un paragraphe titré garde son titre, dans le script (« !… ») et dans l’heure', () => {
    const blocks = [
      { title: 'Nocturnus fictus', items: [scriptOf('Primum fictum.')] },
      { title: null, items: [scriptOf('Secundum fictum.')] },
    ];
    const providers = laudsWith('Psalmi', { parts: [{ key: 'psalmody', blocks, omission: null }] });
    const { blocks: composed } = partOf(compose({}, providers), 'psalmody')!;
    expect(composed.map(({ title }) => title)).toEqual(['Nocturnus fictus', null]);
    const script = listScriptSections(buildHourScript(createTestHourContext(), providers).sections);
    expect(script.find(({ label }) => label === 'Psalmi')?.text).toBe(
      '!Nocturnus fictus\nPrimum fictum.\nSecundum fictum.',
    );
  });

  it('une omission et une absence entre deux textes restent à leur place', () => {
    const { omission } = createOmittedPart('commemorations', 'class', ['110']);
    const absence = { kind: 'absence', file: TEST_OFFICE_FILE, section: 'Ignota' } as const;
    const items = [
      scriptOf('Ante fictum.'),
      omission!,
      scriptOf('Inter fictum.'),
      absence,
      scriptOf('Post.'),
    ];
    const hour = compose({}, laudsWith('Oratio', { parts: [createPart('oration', items)] }));
    expect(listTexts(partOf(hour, 'oration')!.blocks)).toEqual([
      'Ante fictum.',
      'omission',
      'Inter fictum.',
      'absence',
      'Post.',
    ]);
    expect(itemsOf(hour, 'oration')[1]).toEqual(omission);
  });

  it('le sens des parenthèses est celui du fournisseur ; rubrique par défaut', () => {
    const items = [scriptOf('(dictum fictum)', { parentheses: 'said' }), scriptOf('(rubrica ficta)')];
    const hour = compose({}, laudsWith('Oratio', { parts: [createPart('oration', items)] }));
    expect(itemsOf(hour, 'oration')).toMatchObject([
      { text: '(dictum fictum)', parentheses: 'said' },
      { text: '(rubrica ficta)', parentheses: 'rubric' },
    ]);
  });

  it('en Carême, l’« allelúja » est ôté aussi d’un psaume', () => {
    const psalm = createPart('psalmody', [scriptOf('&psalm(8)')]);
    const text = (week: string): string => {
      const texts = [psalmFile(8, ['8:1 Primus * versus, allelúja.'])];
      return listTexts(
        partOf(compose({ office: { week }, texts }, laudsWith('Psalmi', { parts: [psalm] })), 'psalmody')!
          .blocks,
      )[0]!;
    };
    expect(text('Pent06')).toContain('versus, allelúja.');
    expect(text('Quad3')).toContain('8:1 Primus * versus.');
  });

  it('les litanies, comme les preces, changent la salutation de l’heure (DO : `$litaniaflag`)', () => {
    const oration = createPart('oration', [scriptOf('&Dominus_vobiscum1')]);
    const providers = laudsWith('Oratio', { parts: [oration] });
    const greet = (given: TestHour) => listTexts(partOf(compose(given, providers), 'oration')!.blocks);
    const day = { office: { week: 'Pasc2', dayOfWeek: 6 } } as const satisfies TestHour;
    expect(greet({ ...day, date: '2026-04-25' })).toEqual(['/:avis fictus:/']);
    expect(greet({ ...day, date: '2026-04-18' })).toEqual(['V. Exauditio ficta.\nR. Clamor fictus.']);
  });
});

describe('composeHour : rien ne manque sans trace', () => {
  const EMPTY = { blocks: [], omission: { reason: 'empty-text', codeNumbers: [] }, isAssembled: true };
  /** Texte qui n'est dit qu'avant 1960 : ses conditions le vident. */
  const EMPTIED = '(rubrica tridentina)\nTextus fictus.';

  it('un fournisseur qui ne rend aucune partie, ou rend une ligne de titre, est une erreur', () => {
    expect(() => compose({}, laudsWith('Psalmi', { parts: [] }))).toThrow(
      'Aucune partie rendue pour « Psalmi » (lauds)',
    );
    const titled = createPart('litany', [scriptOf('#Litaniæ\nLitaniae fictae.')]);
    const providers = laudsWith('Litaniæ', { parts: [titled] });
    const day = { date: '2026-04-25', office: { week: 'Pasc2', dayOfWeek: 6 } } as const satisfies TestHour;
    expect(() => compose(day, providers)).toThrow(
      'Ligne de titre « #Litaniæ » rendue pour « Litaniæ » (lauds)',
    );
  });

  it('un texte que ses conditions vident est une omission `empty-text`, sous son étiquette', () => {
    const own = compose({ rule: ['Capitulum Versum 2'], sections: { 'Versum 2': EMPTIED } });
    expect(partOf(own, 'versicle')).toMatchObject({ ...EMPTY, title: 'Versus (In loco Capituli)' });
    const items = [scriptOf('\n'), scriptOf('_')];
    const provided = compose({}, laudsWith('Oratio', { parts: [createPart('oration', items)] }));
    expect(partOf(provided, 'oration')).toMatchObject({ ...EMPTY, title: 'Oratio' });
  });

  it('une partie qui dit au moins un mot, une absence ou un titre n’est pas vide', () => {
    const absence = { kind: 'absence', file: TEST_OFFICE_FILE, section: 'Ignota' } as const;
    const blocks = [
      [{ title: null, items: [scriptOf('_'), scriptOf('Verbum.')] }],
      [{ title: null, items: [absence] }],
      [{ title: 'Titulus fictus', items: [] }],
      // Un paragraphe vide à côté d'un paragraphe dit : la partie se dit, sans lui.
      [
        { title: null, items: [scriptOf('')] },
        { title: null, items: [scriptOf('Verbum.')] },
      ],
    ];
    for (const given of blocks) {
      const part = { key: 'oration', blocks: given, omission: null } as const;
      const oration = partOf(compose({}, laudsWith('Oratio', { parts: [part] })), 'oration');
      expect(oration?.omission).toBeNull();
      expect(oration?.blocks).toHaveLength(1);
    }
  });
});

describe('composeHour : provenance', () => {
  const SOURCE: HourTextSource = {
    domain: 'horas',
    file: 'Psalterium/Fictum',
    section: 'Sectio ficta',
    variantCondition: '',
    lines: null,
    provenance: 'psalter',
  };

  it('un texte de fournisseur garde ses sources', () => {
    const oration = createPart('oration', [scriptOf('Oratio ficta.', { sources: [SOURCE] })]);
    const hour = compose({}, laudsWith('Oratio', { parts: [oration] }));
    expect(itemsOf(hour, 'oration')).toMatchObject([{ text: 'Oratio ficta.', sources: [SOURCE] }]);
  });

  it('les lignes fixes ont pour source le gabarit', () => {
    const { sections } = buildHourScript(createTestHourContext(), createTestProviders().providers);
    const source = { file: 'Ordinarium/Laudes', section: '__preamble' };
    const fixed = sections.filter(({ title }) => title === 'Incipit' || title === 'Conclusio');
    expect(fixed.map(({ parts }) => parts[0]?.blocks[0]?.items[0])).toMatchObject([
      { text: '&Alleluia\n', sources: [source] },
      { text: '&Dominus_vobiscum', sources: [source] },
    ]);
  });

  it('heure écrite en entier : chaque texte a sa section, celle qu’un appel nomme comprise', () => {
    const sections = {
      'Special Prima': "Primum fictum.\n&special('Oratio mortuorum', 'Latin')\nUltimum fictum.",
      'Oratio mortuorum': 'Medium fictum.',
    };
    const [part] = compose({ office: { hour: 'prime' }, sections }).parts;
    const items = part!.blocks.flatMap((block) => block.items);
    expect(
      items.map((item) => ('sources' in item ? item.sources.map(({ section }) => section) : null)),
    ).toEqual([['Special Prima'], ['Oratio mortuorum'], ['Special Prima']]);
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
      ['Finis fictus', 'special', []],
    ]);
    expect(partOf({ ...hour, parts: hour.parts.slice(-1) }, 'special')?.omission?.reason).toBe('empty-text');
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

  it('un titre reste, même sans rien sous lui ; il ne se redit pas après une section du gabarit', () => {
    const sections = {
      'Special Prima':
        "#Titulus fictus\nPrimum fictum.\n&special('#Martyrologium', 'Latin')\nMedium fictum.\n\n",
    };
    expect(outline(compose({ ...prime, sections, rule: ['ex C9;'] }))).toEqual([
      ['Titulus fictus', 'special', ['Primum fictum.']],
      ['Martyrologium', 'martyrology', ['Fictum : Martyrologium.']],
      [null, 'special', ['Medium fictum.']],
    ]);
  });

  it('des lignes vides entre deux appels ne font pas une partie', () => {
    const call = "&special('#Martyrologium', 'Latin')";
    const sections = { 'Special Prima': `${call}\n\n_\n${call}` };
    expect(outline(compose({ ...prime, sections })).map(([title]) => title)).toEqual([
      'Martyrologium',
      'Martyrologium',
    ]);
  });

  it('un appel se lit avec des espaces autour ; la section de l’office passe avant celle du gabarit', () => {
    const sections = {
      'Special Prima': "  &special('#Martyrologium' , 'Latin')  ",
      '#Martyrologium': 'Proprium fictum.',
    };
    const { providers, requests } = createTestProviders();
    expect(outline(compose({ ...prime, sections }, providers))).toEqual([
      [null, 'special', ['Proprium fictum.']],
    ]);
    expect(requests).toEqual([]);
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
