// Script d'une heure (lot L8 ; `docs/office.md`, 2.1, 6.4, 8.3 et 11.3), sans base : ordre, étiquettes, omissions,
// verset à la place du capitule, conclusions. Gabarits réduits et textes de remplissage (`support/hour-context.ts`) ;
// l'ordre et les étiquettes de chaque heure de 2026 sont confrontés à Divinum Officium par `test:oracle`.
import { describe, expect, it } from 'vitest';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { mergeHourProviders } from '../../src/office/hour-parts.ts';
import { listScriptSections } from '../../src/office/hour-script-section.ts';
import { buildHourScript, type HourScript } from '../../src/office/hour-script.ts';
import { buildTemplateSection, INITIAL_PROGRESS } from '../../src/office/hour-sections.ts';
import type { HourContext } from '../../src/office/office-types.ts';
import { officeSections, TEST_OFFICE_FILE } from '../support/office-texts.ts';
import { createTestHourContext, type TestHour } from '../support/hour-context.ts';
import { createTestProviders } from '../support/hour-providers.ts';

/** Script avec tous les fournisseurs de remplissage. */
const build = (given: TestHour, providers = createTestProviders().providers): HourScript =>
  buildHourScript(createTestHourContext(given), providers);

/** « étiquette → texte » de chaque section. */
const read = (script: HourScript): readonly (readonly [string, string | null])[] =>
  listScriptSections(script.sections).map(({ label, text }) => [label, text]);

const labelsOf = (script: HourScript): readonly string[] => read(script).map(([label]) => label);
const textOf = (script: HourScript, label: string): string | null | undefined =>
  read(script).find(([name]) => name === label)?.[1];

/** « partie raison numéros » de chaque omission. */
const omissionsOf = (script: HourScript): readonly string[] =>
  script.sections.flatMap(({ parts }) =>
    parts.flatMap(({ key, omission }) =>
      omission === null ? [] : [[key, omission.reason, ...omission.codeNumbers].join(' ')],
    ),
  );

const rulesOf = (context: HourContext): readonly string[] =>
  listRecordedSteps(context.reader.decisions.recorder).map(({ ruleId }) => ruleId);

describe('buildHourScript : ordre, étiquettes, lignes fixes', () => {
  it('suit le gabarit, chaque partie avant ses lignes fixes', () => {
    expect(read(build({}))).toEqual([
      ['Incipit', '&Alleluia\n'],
      ['Psalmi', 'Fictum : Psalmi.'],
      ['Capitulum Hymnus Versus', 'Fictum : Capitulum Hymnus Versus.'],
      ['Canticum: Benedictus', 'Fictum : Canticum: Benedictus.'],
      ['Preces Feriales', 'Fictum : Preces Feriales.'],
      ['Oratio', 'Fictum : Oratio.'],
      ['Conclusio', '&Dominus_vobiscum'],
    ]);
  });

  it('dit les lignes fixes après la partie du fournisseur (rubrique de Matines)', () => {
    const script = build({ office: { hour: 'matins' } });
    expect(textOf(script, 'Psalmi cum lectionibus')).toBe(
      'Fictum : Psalmi cum lectionibus.\n\n$rubrica Matutinum\n',
    );
  });

  it('Prime : oraison du gabarit, « Pretiósa » après le martyrologe', () => {
    const { providers, requests } = createTestProviders();
    const script = build({ office: { hour: 'prime' } }, providers);
    expect(textOf(script, 'Oratio')).toBe('&Dominus_vobiscum\n$oratio_Domine\n');
    expect(textOf(script, 'Martyrologium')).toBe('Fictum : Martyrologium.\n\n$Pretiosa\n');
    expect(textOf(script, 'De Officio Capituli')).toBe('&Gloria\n');
    // L'oraison, l'ouverture et la conclusion ne sont demandées à personne.
    expect(requests.map(({ title }) => title)).toEqual([
      'Hymnus',
      'Capitulum Responsorium Versus',
      'Martyrologium',
      'Lectio brevis',
    ]);
  });

  it('« ex C9 » : pas de « Pretiósa »', () => {
    const script = build({ office: { hour: 'prime' }, rule: ['ex C9;'] });
    expect(textOf(script, 'Martyrologium')).toBe('Fictum : Martyrologium.');
  });

  it('Complies : leçon commune, puis l’ouverture ; antienne de la Vierge sous son étiquette', () => {
    const lesson = officeSections('Psalterium/Special/Minor Special', {
      'Lectio Completorium': 'Lectio ficta.',
    });
    const script = build({ office: { hour: 'compline' }, texts: lesson });
    expect(textOf(script, 'Lectio brevis')).toBe('Lectio ficta.\n\n\n$Benedicite\n\n&Alleluia\n');
    const section = script.sections.find(({ title }) => title === 'Lectio brevis');
    expect(section?.parts.map(({ key }) => key)).toEqual(['short-lesson', 'opening']);
    expect(labelsOf(script).at(-1)).toBe('Antiphona finalis B.M.V.');
  });

  it('une leçon de Complies absente de la base reste une absence', () => {
    const script = build({ office: { hour: 'compline' } });
    expect(textOf(script, 'Lectio brevis')).toMatch(/^⟦manquant .*Lectio Completorium⟧/u);
  });

  it('passe à chaque partie ce que les précédentes ont dit', () => {
    const { providers, requests } = createTestProviders({ 'Preces Feriales': { hasPreces: true } });
    const script = build({}, providers);
    const progress = requests.map(({ title, progress: { hasPreces } }) => [title, hasPreces]);
    expect(progress).toContainEqual(['Preces Feriales', false]);
    expect(progress).toContainEqual(['Oratio', true]);
    expect(script.progress).toMatchObject({ hasPreces: true, hasLitany: false });
  });
});

describe('buildHourScript : parties pas encore assemblées', () => {
  it('sans fournisseur, l’étiquette reste et le texte est inconnu, jamais inventé ni vide', () => {
    const script = build({}, {});
    expect(read(script)).toEqual([
      ['Incipit', '&Alleluia\n'],
      ['Psalmi', null],
      ['Capitulum Hymnus Versus', null],
      ['Canticum: Benedictus', null],
      ['Preces Feriales', null],
      ['Oratio', null],
      ['Conclusio', '&Dominus_vobiscum'],
    ]);
    // Une seule partie qui manque suffit : la section n'a pas de texte.
    const rubric = build({ office: { hour: 'matins' } }, {});
    expect(textOf(rubric, 'Psalmi cum lectionibus')).toBeNull();
    const chapter = script.sections.find(({ title }) => title === 'Capitulum Hymnus Versus');
    expect(chapter?.parts).toEqual(
      ['chapter', 'hymn', 'versicle'].map((key) => ({
        key,
        blocks: [],
        omission: null,
        isAssembled: false,
      })),
    );
  });

  it('un titre d’une heure n’a qu’un fournisseur', () => {
    const table = { lauds: { Psalmi: () => ({ parts: [] }) } };
    expect(() => mergeHourProviders([table, table])).toThrow('Deux fournisseurs pour « Psalmi » (lauds).');
    const other = { lauds: { Oratio: () => ({ parts: [] }) }, vespers: { Psalmi: () => ({ parts: [] }) } };
    expect(Object.keys(mergeHourProviders([table, other]).lauds ?? {})).toEqual(['Psalmi', 'Oratio']);
  });
});

describe('buildHourScript : prélude', () => {
  const sections = { 'Prelude Vespera': 'Praeludium fictum.' };

  it('se dit en tête, sans étiquette, à la seule heure qu’il nomme', () => {
    const script = build({ office: { hour: 'vespers', side: 3 }, sections });
    expect(read(script)[0]).toEqual(['', 'Praeludium fictum.\n']);
    expect(script.sections[0]?.parts[0]?.key).toBe('prelude');
    expect(labelsOf(build({ sections }))[0]).toBe('Incipit');
  });

  it('noté dans l’explication, là où il se dit seulement', () => {
    const listRules = (hour: 'lauds' | 'vespers') => {
      const context = createTestHourContext({ office: { hour }, sections });
      buildHourScript(context, createTestProviders().providers);
      return rulesOf(context);
    };
    expect(listRules('vespers')).toEqual(['specialday.prelude']);
    expect(listRules('lauds')).toEqual([]);
  });
});

describe('buildHourScript : « Omit »', () => {
  it('ôte la partie et ses lignes fixes, garde l’étiquette', () => {
    const { providers, requests } = createTestProviders();
    const script = build({ rule: ['Omit Incipit Hymnus Preces Conclusio'] }, providers);
    expect(textOf(script, 'Incipit')).toBe('');
    expect(textOf(script, 'Preces Feriales')).toBe('');
    expect(textOf(script, 'Conclusio')).toBe('');
    // Laudes : l'hymne est sous le titre du capitule, que cette règle n'omet pas.
    expect(textOf(script, 'Capitulum Hymnus Versus')).toBe('Fictum : Capitulum Hymnus Versus.');
    expect(requests.map(({ title }) => title)).not.toContain('Preces Feriales');
    expect(omissionsOf(script)).toEqual(['opening rule 180', 'preces rule 260', 'conclusion rule 180']);
  });

  it('note chaque omission une fois, avec son titre', () => {
    const context = createTestHourContext({ rule: ['Omit Incipit Conclusio'] });
    buildHourScript(context, createTestProviders().providers);
    const steps = listRecordedSteps(context.reader.decisions.recorder);
    expect(steps.map(({ ruleId, parameters }) => [ruleId, parameters])).toEqual([
      ['hour.section-omitted', { title: 'Incipit' }],
      ['hour.section-omitted', { title: 'Conclusio' }],
    ]);
  });

  it('« Omit ad Matutinum » ne vaut qu’à Matines', () => {
    const rule = ['Omit ad Matutinum Incipit Invitatorium Hymnus'];
    expect(omissionsOf(build({ rule, office: { hour: 'matins' } }))).toEqual([
      'opening rule 180',
      'invitatory rule 182',
      'hymn rule 185',
    ]);
    expect(omissionsOf(build({ rule }))).toEqual([]);
  });

  it('nomme la section par son premier mot : « Capitulum » ôte les trois parties', () => {
    const script = build({ rule: ['Omit Capitulum'], office: { hour: 'prime' } });
    expect(textOf(script, 'Capitulum Responsorium Versus')).toBe('');
    expect(omissionsOf(script)).toEqual([
      'chapter rule 240',
      'short-responsory rule 243',
      'versicle rule 205',
    ]);
  });
});

describe('buildHourScript : verset à la place du capitule', () => {
  const sections = { 'Versum 2': 'V. Versus fictus.\nR. Responsum fictum.' };
  const replaced = 'Versus (In loco Capituli)';
  const isReplaced = (rule: string, hour: 'lauds' | 'prime' | 'vespers'): boolean =>
    labelsOf(build({ rule: [rule], sections, office: { hour } })).includes(replaced);

  it.each([
    ['Capitulum Versum 2', { lauds: true, prime: true, vespers: true }],
    ['Capitulum Versum 2 ad Laudes tantum', { lauds: true, prime: false, vespers: false }],
    ['Capitulum Versum 2 ad Laudes et Vesperas', { lauds: true, prime: false, vespers: true }],
  ] as const)('« %s »', (rule, expected) => {
    for (const hour of ['lauds', 'prime', 'vespers'] as const) {
      expect([hour, isReplaced(rule, hour)]).toEqual([hour, expected[hour]]);
    }
  });

  it('dit le verset de l’office, et la raison de chaque partie remplacée', () => {
    const script = build({ rule: ['Capitulum Versum 2'], sections });
    expect(textOf(script, replaced)).toBe('V. Versus fictus.\nR. Responsum fictum.\n');
    expect(omissionsOf(script)).toEqual(['chapter replaced 240', 'hymn replaced 185']);
  });

  it.each([
    ['V. Versus fictus.\nR. Responsum fictum.', 'un verset'],
    ['Ant. Antiphona ficta.', 'une antienne'],
  ])('l’explication dit ce que c’est : %j, %s', (text, said) => {
    // Pâques et son octave : DO garde l'étiquette « Versus », et la section donne une antienne.
    const context = createTestHourContext({ rule: ['Capitulum Versum 2'], sections: { 'Versum 2': text } });
    buildHourScript(context, createTestProviders().providers);
    const steps = listRecordedSteps(context.reader.decisions.recorder);
    expect(steps.map(({ ruleId, parameters }) => [ruleId, parameters])).toEqual([
      ['hour.versicle-instead-of-chapter', { said }],
    ]);
  });

  it('passe avant « Omit », qui nomme aussi le capitule', () => {
    const script = build({ rule: ['Capitulum Versum 2', 'Omit Capitulum'], sections });
    expect(textOf(script, replaced)).toBe('V. Versus fictus.\nR. Responsum fictum.\n');
  });

  it('sans verset propre, celui du commun ; sans verset du tout, une absence', () => {
    const commune = 'Commune/C10';
    const texts = officeSections(commune, { 'Versum 2': 'V. Communis fictus.' });
    const given = { rule: ['Capitulum Versum 2'], commune };
    expect(textOf(build({ ...given, texts }), replaced)).toBe('V. Communis fictus.\n');
    expect(textOf(build({ ...given, texts, sections }), replaced)).toBe(
      'V. Versus fictus.\nR. Responsum fictum.\n',
    );
    expect(textOf(build(given), replaced)).toBe(`⟦manquant ${TEST_OFFICE_FILE}:Versum 2⟧`);
  });

  it('Complies : ni capitule, ni répons, ni verset, ni étiquette', () => {
    const context = createTestHourContext({
      rule: ['Capitulum Versum 2'],
      sections,
      office: { hour: 'compline' },
    });
    const script = buildHourScript(context, createTestProviders().providers);
    expect(labelsOf(script)).toEqual([
      'Incipit',
      'Lectio brevis',
      'Psalmi',
      'Oratio',
      'Conclusio',
      'Antiphona finalis B.M.V.',
    ]);
    expect(omissionsOf(script)).toEqual([
      'chapter rule 240',
      'short-responsory rule 243',
      'versicle rule 205',
    ]);
    expect(rulesOf(context)).toEqual(['hour.compline-without-chapter']);
  });

  it('l’explication cite chaque numéro que donne une omission', () => {
    const cases: readonly TestHour[] = [
      { rule: ['Capitulum Versum 2'], sections, office: { hour: 'compline', side: 3, week: 'Pasc0' } },
      { rule: ['Capitulum Versum 2'], sections, office: { hour: 'terce', week: 'Pasc0' } },
      {
        rule: ['Omit Incipit Capitulum Preces Martyrologium De Lectio Conclusio'],
        office: { hour: 'prime' },
      },
      { rule: ['Omit Incipit Invitatorium Hymnus'], office: { hour: 'matins' } },
    ];
    for (const given of cases) {
      const texts = officeSections('Ordinarium/Minor', { __preamble: '#Capitulum Responsorium Versus' });
      const context = createTestHourContext({ ...given, texts });
      const script = buildHourScript(context, createTestProviders().providers);
      const numbers = script.sections.flatMap(({ parts }) =>
        parts.flatMap(({ omission }) => omission?.codeNumbers ?? []),
      );
      const cited = listRecordedSteps(context.reader.decisions.recorder).flatMap(({ ruleId }) =>
        getRuleCatalogueEntry(ruleId).citations.map(({ number }) => number),
      );
      expect(numbers.length).toBeGreaterThan(1);
      expect(numbers.filter((number) => !cited.includes(number))).toEqual([]);
    }
  });
});

describe('buildHourScript : oraison limitée (triduum)', () => {
  it.each(['prime', 'compline'] as const)('%s : celle de l’office, sans les lignes du gabarit', (hour) => {
    const context = createTestHourContext({
      rule: ['Limit Benedictiones Oratio'],
      office: { hour },
    });
    const script = buildHourScript(context, createTestProviders().providers);
    expect(textOf(script, 'Oratio')).toBe('Fictum : Oratio.');
    expect(rulesOf(context)).toEqual(['hour.own-oration']);
  });
});

describe('buildHourScript : conclusion propre', () => {
  const given = {
    rule: ['Special Conclusio'],
    sections: { Conclusio: 'V. Finis fictus.' },
  };

  it('remplace les lignes du gabarit', () => {
    const context = createTestHourContext(given);
    const script = buildHourScript(context, createTestProviders().providers);
    expect(textOf(script, 'Conclusio')).toBe('V. Finis fictus.\n');
    expect(rulesOf(context)).toEqual(['hour.own-conclusion']);
  });

  it('absente de l’office : une absence, pas la conclusion ordinaire', () => {
    const script = build({ rule: given.rule });
    expect(textOf(script, 'Conclusio')).toBe(`⟦manquant ${TEST_OFFICE_FILE}:Conclusio⟧`);
  });

  it('Complies : plus d’antienne de la Vierge, ni son étiquette', () => {
    const script = build({ ...given, office: { hour: 'compline' } });
    expect(labelsOf(script).at(-1)).toBe('Conclusio');
    expect(omissionsOf(script)).toEqual(['marian-antiphon rule 181']);
  });
});

describe('buildHourScript : litanies à la fin de Laudes', () => {
  const day = (date: string, week: string, dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6): TestHour => ({
    date,
    office: { week, dayOfWeek },
  });
  const hasLitany = (given: TestHour): boolean => labelsOf(build(given)).includes('Litaniæ');

  it('25 avril : conclusion courte, puis les litanies', () => {
    const context = createTestHourContext(day('2026-04-25', 'Pasc2', 6));
    const script = buildHourScript(context, createTestProviders().providers);
    expect(read(script).slice(-2)).toEqual([
      ['Conclusio', '$Domine exaudi\n&Benedicamus_Domino\n'],
      ['Litaniæ', 'Fictum : Litaniæ.'],
    ]);
    expect(script.progress.hasLitany).toBe(true);
    expect(rulesOf(context)).toEqual(['hour.greater-litanies']);
  });

  it('elles savent ce qui les précède, et ce qu’elles annoncent reste', () => {
    const { providers, requests } = createTestProviders({ 'Preces Feriales': { hasPreces: true } });
    build(day('2026-04-25', 'Pasc2', 6), providers);
    expect(requests.at(-1)).toMatchObject({ title: 'Litaniæ', progress: { hasPreces: true } });
    const announcing = createTestProviders({ Litaniæ: { hasPreces: true } }).providers;
    expect(build(day('2026-04-25', 'Pasc2', 6), announcing).progress).toMatchObject({
      hasPreces: true,
      hasLitany: true,
    });
  });

  it('après elles, plus d’antienne de la Vierge', () => {
    const context = createTestHourContext();
    const template = { title: 'Antiphona finalis', lines: [] } as const;
    const request = { context, providers: createTestProviders().providers, template, sources: [] };
    const build = (hasLitany: boolean) =>
      buildTemplateSection({ ...request, progress: { ...INITIAL_PROGRESS, hasLitany } }).sections;
    expect(build(true)).toMatchObject([{ label: null, parts: [{ omission: { reason: 'rule' } }] }]);
    expect(build(false)).toMatchObject([{ label: 'Antiphona finalis B.M.V.', parts: [{ omission: null }] }]);
  });

  it('dimanche et lundi de Pâques : reportées au mardi (CR n. 80)', () => {
    expect(hasLitany(day('2038-04-25', 'Pasc0', 0))).toBe(false);
    expect(hasLitany(day('2011-04-25', 'Pasc0', 1))).toBe(false);
    expect(hasLitany(day('2038-04-27', 'Pasc0', 2))).toBe(true);
    expect(hasLitany(day('2011-04-26', 'Pasc0', 2))).toBe(true);
    // Mardi de Pâques le 25 : à sa date. Les autres mardis de Pâques n'en ont pas.
    expect(hasLitany(day('2000-04-25', 'Pasc0', 2))).toBe(true);
    expect(hasLitany(day('2026-04-07', 'Pasc0', 2))).toBe(false);
    expect(hasLitany(day('2026-04-27', 'Pasc3', 1))).toBe(false);
  });

  it('jamais à une autre heure, un autre mois, ni au Petit Office', () => {
    const { office, date } = day('2026-04-25', 'Pasc2', 6);
    expect(hasLitany({ date: date!, office: { ...office, hour: 'vespers' } })).toBe(false);
    expect(hasLitany(day('2026-07-25', 'Pent08', 6))).toBe(false);
    const context = createTestHourContext(day('2026-04-25', 'Pasc2', 6));
    const little = { ...context, office: { ...context.office, kind: 'little-office' } } as HourContext;
    const script = buildHourScript(little, createTestProviders().providers);
    expect(labelsOf(script)).not.toContain('Litaniæ');
  });
});
