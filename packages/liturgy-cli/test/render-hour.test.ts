// Rendu de `hour`, ligne par ligne, sans base (ADR 0010, lot L17). En-tête : chaque champ de l'office reçoit une valeur à
// lui, donc deux champs échangés, une valeur en dur ou une ligne ôtée font échouer. Parties : chaque sorte de morceau, et
// ce qui manque, dit en tête et à sa place. Les heures sont faites à la main : aucun test ne suppose quelles heures le
// moteur compose. Fichiers fictifs, aucun texte liturgique.
import { describe, expect, test } from 'vitest';
import {
  OFFICE_HOURS,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
  type HourAbsence,
  type HourItem,
  type HourOffice,
  type HourOmission,
  type HourOmissionReason,
  type HourPart,
  type HourPsalmPiece,
  type HourTextPiece,
  type HourTextSource,
} from '@vigilia/liturgy-engine';
import { assessHourCompleteness, renderStepPhrase } from '../src/index.ts';
import { describeHourJson } from '../src/json-output.ts';
import { CODE_NUMBERS_NOTE } from '../src/render-common.ts';
import { describeHourCommemorations, renderHour } from '../src/render-hour.ts';
import { createMemoryEngineData, MEMORY_TEXTS } from './support/memory-content.ts';
import { computeMemoryCompline } from './support/memory-hours.ts';

const settings = parseEngineSettings({ policy: 'written-rubrics' });
const { data } = createMemoryEngineData();
const base = computeMemoryCompline(settings);
const POLICY_LINE =
  'Politique : written-rubrics (lecture des rubriques écrites là où elle existe, Divinum Officium ailleurs).';

const source = (section: string, more: Partial<HourTextSource> = {}): HourTextSource => ({
  domain: 'horas',
  file: 'Commune/C0',
  section,
  variantCondition: '',
  lines: null,
  provenance: 'common',
  ...more,
});
const text = (value: string, ...sources: HourTextSource[]): HourTextPiece => ({
  kind: 'text',
  text: value,
  token: null,
  parentheses: 'rubric',
  sources,
});
const psalm = (more: Partial<HourPsalmPiece>): HourPsalmPiece => ({
  kind: 'psalm',
  psalm: { number: 4, from: null, to: null },
  text: 'Versus fictus.',
  doxology: 'gloria',
  sources: [source('Psalmus')],
  heading: null,
  resumesAntiphon: false,
  ...more,
});
const omission = (more: Partial<HourOmission> = {}): HourOmission => ({
  kind: 'omission',
  part: 'hymn',
  reason: 'rule',
  codeNumbers: [],
  token: null,
  notice: null,
  ...more,
});
const absence: HourAbsence = { kind: 'absence', file: 'Sancti/Fictum', section: 'Lectio ficta' };
const part = (more: Partial<HourPart> = {}, ...items: HourItem[]): HourPart => ({
  key: 'hymn',
  title: null,
  blocks: items.length === 0 ? [] : [{ title: null, items }],
  omission: null,
  isAssembled: true,
  ...more,
});
const UNASSEMBLED = part({ key: 'psalmody', title: 'Titulus psalmorum', isAssembled: false });
const SAID = part({ key: 'oration' }, text('Textus.', source('Oratio')));

/** Rendu d'une heure faite de ces parties. */
function render(parts: readonly HourPart[], options: { structure?: boolean; explain?: boolean } = {}) {
  const hour: ComposedHour = { ...base, parts };
  return renderHour({ hour, data, settings, isPriest: false, explain: false, structure: false, ...options });
}

/** Lignes d'une seule partie, sans la ligne vide qui la précède. */
function renderPart(given: HourPart, structure = false): string[] {
  const lines = render([given], { structure });
  const start = lines.findIndex((line) => line.startsWith(`[${given.key}]`));
  const end = lines.indexOf('', start);
  return lines.slice(start, end === -1 ? undefined : end);
}

/** En-tête d'une heure entière d'une partie, dont l'office change. */
function renderHeader(changes: Partial<HourOffice>, isPriest = false, calendar = data): string[] {
  const hour = { ...base, office: { ...base.office, ...changes }, parts: [SAID] };
  const lines = renderHour({ hour, data: calendar, settings, isPriest, explain: false, structure: true });
  return lines.slice(0, lines.indexOf(''));
}

/**
 * Mémoires que le moteur n'a pas calculées. Le lot L7 ôte `null` du type `HourOffice.commemorations` : la conversion
 * compile avant et après lui.
 */
const UNCOMPUTED = { commemorations: null } as unknown as Pick<HourOffice, 'commemorations'>;

/** Mémoire fictive d'une heure. */
const commemorate = (id: string, side: 1 | 2 | 3, file = id) =>
  ({ id, file, side, origin: 'day', key: null, ruleLines: { text: '', lines: [] } }) as const;

describe('en-tête : l’office de l’heure', () => {
  test('chaque champ à sa place', () => {
    const header = renderHeader(
      {
        hour: 'vespers',
        side: 1,
        officeDate: parseCivilDate('2026-11-20'),
        file: 'Sancti/11-20',
        title: ' Titulus fictus\tClassis  ficta',
        concurrent: { file: 'Sancti/10-07', side: 3, rank: 5, isCommemoratedAtVespers: true },
        season: { season: 'lent', period: 'holy-week' },
        week: 'Pent23',
        monthWeek: '102-4',
        color: {
          color: 'violet',
          permittedColor: null,
          ruleId: 'color.rose-sundays',
          parts: [{ part: 'mass', color: 'red', ruleId: 'color.rose-sundays' }],
        },
        commune: { type: 'vide', name: 'C7' },
        scriptureFile: 'Tempora/Fictum',
        commemorations: [commemorate('Sancti/11-17', 1), commemorate('memoria-ficta', 3, 'Sancti/10-07')],
      },
      true,
    );
    expect(header).toEqual([
      'Heure : Vêpres (vespers), mercredi 7 octobre 2026 (2026-10-07)',
      'Composition : heure entière (1 partie).',
      "Office de l'heure : Titulus fictus Classis ficta (Sancti/11-20)",
      "Jour de l'office : vendredi 20 novembre 2026 (2026-11-20)",
      'Côté : 1 (premières Vêpres, et Complies qui les suivent)',
      'Office concurrent : Festum fictum primum (Sancti/10-07), côté 3, en mémoire à Vêpres',
      'Temps liturgique : Carême (Semaine sainte)',
      'Semaine : Pent23 ; semaine du mois : 102-4',
      "Couleur de l'office : violet (messe : rouge)",
      'Commun : vide C7',
      'Écriture courante : Tempora/Fictum',
      'Mémoires : Sancti/11-17 (Festum fictum alterum), côté 1 ; memoria-ficta, côté 3',
      'Récitant : prêtre ou diacre (--priest)',
      POLICY_LINE,
    ]);
  });

  test('champs absents : « aucun », « aucune règle » ; lignes facultatives ôtées', () => {
    const header = renderHeader({
      title: ' ',
      concurrent: null,
      monthWeek: null,
      week: 'Pent19',
      color: null,
      commune: null,
      scriptureFile: null,
      commemorations: [],
    });
    expect(header.slice(2)).toEqual([
      "Office de l'heure : Sancti/10-07",
      "Jour de l'office : mercredi 7 octobre 2026 (2026-10-07)",
      'Côté : 3 (secondes Vêpres, et Complies qui les suivent)',
      'Office concurrent : aucun',
      'Temps liturgique : temps « per annum » (après la Pentecôte)',
      'Semaine : Pent19',
      "Couleur de l'office : aucune règle",
      'Commun : aucun',
      'Mémoires : aucune',
      'Récitant : ni prêtre ni diacre (par défaut)',
      POLICY_LINE,
    ]);
  });

  test('nom de chaque heure, sens de chaque côté', () => {
    const names = OFFICE_HOURS.map((hour) => renderHeader({ hour })[0]!.split(',')[0]);
    expect(names).toEqual([
      'Heure : Matines (matins)',
      'Heure : Laudes (lauds)',
      'Heure : Prime (prime)',
      'Heure : Tierce (terce)',
      'Heure : Sexte (sext)',
      'Heure : None (none)',
      'Heure : Vêpres (vespers)',
      'Heure : Complies (compline)',
    ]);
    expect(renderHeader({ side: 2 })).toContain('Côté : 2 (de Matines à None)');
  });

  test('office concurrent et mémoires : titre lu au jour de leur côté, mémoire à Vêpres ou non', () => {
    // Un titre change le jeudi (férie 5) : lendemain du mercredi 7 octobre.
    const rank = { domain: 'horas', file: 'Sancti/11-30', section: 'Rank' } as const;
    const opened = createMemoryEngineData([
      ...MEMORY_TEXTS,
      { ...rank, text: 'Titulus vulgaris;;Simplex;;1' },
      { ...rank, text: 'Titulus crastinus;;Simplex;;1', variantCondition: 'feria 5' },
    ]);
    const describeWith = (side: 1 | 3) => {
      const concurrent = { file: rank.file, side, rank: 1, isCommemoratedAtVespers: false };
      const header = renderHeader({ concurrent }, false, opened.data);
      return header.find((line) => line.startsWith('Office concurrent'));
    };
    const line = (title: string, side: number) =>
      `Office concurrent : ${title} (Sancti/11-30), côté ${side}, sans mémoire à Vêpres`;
    expect(describeWith(1)).toBe(line('Titulus crastinus', 1));
    expect(describeWith(3)).toBe(line('Titulus vulgaris', 3));
    const items = [commemorate(rank.file, 1), commemorate(rank.file, 2)];
    expect(describeHourCommemorations(items, opened.data, base.office.date)).toBe(
      'Sancti/11-30 (Titulus crastinus), côté 1 ; Sancti/11-30 (Titulus vulgaris), côté 2',
    );
  });

  test('mémoire de l’office concurrent : affirmée par des Vêpres aux mémoires calculées, elles seules', () => {
    const concurrent = { file: 'Sancti/11-30', side: 1, rank: 5, isCommemoratedAtVespers: true } as const;
    const describeAt = (changes: Partial<HourOffice>) =>
      renderHeader({ concurrent, ...changes }).find((line) => line.startsWith('Office concurrent'));
    const retained =
      'Office concurrent : Sancti/11-30, côté 1, mémoire retenue par la concurrence ; dite ou non : voir « Mémoires » à Vêpres';
    expect(describeAt({ hour: 'vespers', commemorations: [commemorate('Sancti/11-30', 1)] })).toBe(
      'Office concurrent : Sancti/11-30, côté 1, en mémoire à Vêpres',
    );
    expect(describeAt({ hour: 'vespers', ...UNCOMPUTED })).toBe(retained);
    expect(describeAt({ hour: 'compline', commemorations: [] })).toBe(retained);
  });

  test('mémoires pas encore calculées : jamais « aucune »', () => {
    const { date } = base.office;
    expect(describeHourCommemorations(null, data, date)).toBe(
      'pas encore calculées par le moteur à cette heure',
    );
    expect(describeHourCommemorations([], data, date)).toBe('aucune');
  });

  test('Petit Office : ses seules lignes, rien du jour', () => {
    const { date, dayOfWeek, rank, laudsScheme, ruleLines, explanation } = base.office;
    const common = { date, dayOfWeek, rank, laudsScheme, ruleLines, explanation };
    const commune = { type: 'ex', name: 'C11' };
    const own = { kind: 'little-office', hour: 'sext', side: 2, file: 'Commune/C12', week: 'Adv1' } as const;
    const office = { ...common, ...own, commune };
    const hour = { ...base, office, parts: [SAID] };
    const lines = renderHour({ hour, data, settings, isPriest: false, explain: false, structure: true });
    expect(lines.slice(0, lines.indexOf(''))).toEqual([
      'Heure : Sexte (sext), mercredi 7 octobre 2026 (2026-10-07)',
      'Composition : heure entière (1 partie).',
      "Office de l'heure : Petit Office de la Sainte Vierge (Commune/C12)",
      'Côté : 2 (de Matines à None)',
      'Semaine : Adv1',
      'Commun : ex C11',
      'Récitant : ni prêtre ni diacre (par défaut)',
      POLICY_LINE,
    ]);
  });
});

describe('ce qui manque à une heure', () => {
  test('entière : toutes les parties composées ; une omission voulue n’est pas un manque', () => {
    expect(render([SAID, part({ omission: omission() })])[1]).toBe(
      'Composition : heure entière (2 parties).',
    );
  });

  test('partie pas encore composée : en tête, puis à sa place, sans source ni texte', () => {
    const lines = render([SAID, UNASSEMBLED, part({ isAssembled: false })]);
    expect(lines[1]).toBe(
      'HEURE INCOMPLÈTE : parties que le moteur ne compose pas encore (2 sur 3) : [psalmody] Titulus psalmorum ; [hymn].',
    );
    expect(lines.join('\n')).not.toContain('entière');
    expect(lines.slice(lines.indexOf('[psalmody] Titulus psalmorum'))).toEqual([
      '[psalmody] Titulus psalmorum',
      '> PAS ENCORE COMPOSÉE par le moteur : ni omise, ni absente de la base.',
      '',
      '[hymn]',
      '> PAS ENCORE COMPOSÉE par le moteur : ni omise, ni absente de la base.',
    ]);
  });

  test('partie composée en partie seulement : dite avant ses textes', () => {
    const partial = part({ isAssembled: false }, text('Textus.', source('Hymnus')));
    expect(renderPart(partial)).toEqual([
      '[hymn]',
      "> INCOMPLÈTE : le moteur ne la compose pas encore en entier ; ce qui suit n'en est qu'une part.",
      'Sources : horas/Commune/C0 [Hymnus]',
      'Textus.',
    ]);
    expect(render([partial])[1]).toBe(
      'HEURE INCOMPLÈTE : parties que le moteur ne compose pas encore (1 sur 1) : [hymn].',
    );
  });

  test('texte absent de la base : en tête, puis à sa place', () => {
    const lines = render([part({}, text('Textus.', source('Hymnus')), absence), UNASSEMBLED]);
    expect(lines.slice(1, 3)).toEqual([
      'HEURE INCOMPLÈTE : parties que le moteur ne compose pas encore (1 sur 2) : [psalmody] Titulus psalmorum.',
      'HEURE INCOMPLÈTE : textes absents de la base (1) : Sancti/Fictum [Lectio ficta].',
    ]);
    expect(render([part({}, absence)])[1]).toBe(
      'HEURE INCOMPLÈTE : textes absents de la base (1) : Sancti/Fictum [Lectio ficta].',
    );
    expect(renderPart(part({}, absence))).toEqual([
      '[hymn]',
      '> ABSENT DE LA BASE : Sancti/Fictum [Lectio ficta].',
    ]);
  });

  test('aucune partie : jamais « entière »', () => {
    expect(render([])[1]).toBe("HEURE INCOMPLÈTE : le moteur n'a rendu aucune partie.");
    expect(assessHourCompleteness({ ...base, parts: [] }).isComplete).toBe(false);
  });

  test('mémoires pas encore calculées : dit en tête, même si chaque partie est composée', () => {
    const lines = renderHeader(UNCOMPUTED);
    expect(lines[1]).toBe(
      "HEURE INCOMPLÈTE : mémoires que le moteur n'a pas encore calculées ; s'il y en a, aucune n'est dite.",
    );
    expect(lines).toContain('Mémoires : pas encore calculées par le moteur à cette heure');
    expect(lines.join('\n')).not.toContain('entière');
    const hour = { ...base, office: { ...base.office, ...UNCOMPUTED }, parts: [SAID] };
    expect(describeHourJson(hour, false)).toMatchObject({
      isComplete: false,
      unassembledParts: [],
      areCommemorationsComputed: false,
      absentTexts: [],
    });
  });

  test('--json : les mêmes manques, avant l’heure', () => {
    const parts = [SAID, UNASSEMBLED, part({}, absence)];
    const json = describeHourJson({ ...base, parts }, false);
    expect(json).toEqual({
      isComplete: false,
      unassembledParts: [{ key: 'psalmody', title: 'Titulus psalmorum' }],
      areCommemorationsComputed: true,
      absentTexts: [{ file: 'Sancti/Fictum', section: 'Lectio ficta' }],
      hour: { ...base, parts },
    });
    const missing = ['unassembledParts', 'areCommemorationsComputed', 'absentTexts'];
    expect(Object.keys(json)).toEqual(['isComplete', ...missing, 'hour']);
    expect(describeHourJson({ ...base, parts: [SAID] }, false).isComplete).toBe(true);
  });
});

describe('parties', () => {
  test('titre latin, sources distinctes avec leur condition et leurs lignes, textes tels quels', () => {
    const lines = renderPart(
      part(
        { key: 'chapter', title: 'Titulus capituli' },
        text('v. Textus * primus.\n_\n$Fictum', source('Prima', { variantCondition: 'conditio ficta' })),
        text('Textus secundus.', source('Altera', { lines: [2, 2] }), source('Tertia', { lines: [3, 5] })),
        text('Textus tertius.', source('Altera', { lines: [2, 2] })),
      ),
    );
    expect(lines).toEqual([
      '[chapter] Titulus capituli',
      'Sources : horas/Commune/C0 [Prima] (conditio ficta) ; horas/Commune/C0 [Altera], ligne 2 ; horas/Commune/C0 [Tertia], lignes 3 à 5',
      'v. Textus * primus.\n_\n$Fictum',
      'Textus secundus.',
      'Textus tertius.',
    ]);
  });

  test('texte sans source : « aucune », jamais tu', () => {
    expect(renderPart(part({}, text('Textus.')))).toEqual(['[hymn]', 'Sources : aucune', 'Textus.']);
  });

  const verse = (number: number, letter: string | null = null) => ({ verse: number, letter });
  const heading = { title: 'Canticum fictum', place: 'Fict. 1:2-3' };
  test.each([
    ['entier', { psalm: { number: 150, from: null, to: null } }, 'Psaume 150'],
    ['coupé', { psalm: { number: 54, from: verse(2), to: verse(16, 'b') } }, 'Psaume 54, versets 2 à 16b'],
    [
      'à partir d’un verset',
      { psalm: { number: 9, from: verse(20, 'a'), to: null } },
      'Psaume 9, à partir du verset 20a',
    ],
    [
      'jusqu’à un verset',
      { psalm: { number: 9, from: null, to: verse(11) } },
      "Psaume 9, jusqu'au verset 11",
    ],
    [
      'cantique, avec le titre et le lieu de la base',
      { psalm: { number: 233, from: verse(2), to: verse(3) }, heading },
      'Canticum fictum (Fict. 1:2-3)',
    ],
    [
      'cantique sans titre',
      { psalm: { number: 151, from: null, to: verse(3) } },
      "Cantique 151 (numéro de Divinum Officium), jusqu'au verset 3",
    ],
  ])('psaume %s', (_name, more, label) => {
    expect(renderPart(part({ key: 'psalmody' }, psalm(more)))).toEqual([
      '[psalmody]',
      'Sources : horas/Commune/C0 [Psalmus]',
      `> ${label}`,
      'Versus fictus.',
    ]);
  });

  const reasons: Readonly<Record<HourOmissionReason, string>> = {
    rule: "règle de l'office ([Rule])",
    season: 'temps liturgique',
    office: "nature de l'office (triduum, défunts, samedi de la Vierge)",
    class: 'classe du jour',
    replaced: 'une autre partie en tient lieu',
    follows: "dite par l'heure ou la prière qui suit",
    'empty-text': "la base a ce texte, mais rien n'en reste ce jour-là",
  };
  test.each(Object.entries(reasons))('partie omise, raison %s', (reason, label) => {
    const omitted = part({ omission: omission({ reason: reason as HourOmissionReason }) });
    expect(renderPart(omitted)).toEqual(['[hymn]', `> Partie omise. Raison : ${label}.`]);
  });

  test('omission à sa place : appel ou texte, partie s’il s’agit d’une autre, numéros du Code, avis', () => {
    const items = [
      omission({ token: '&Ficta', codeNumbers: ['1', '2b'], notice: 'Avis fictif' }),
      omission({ part: 'preces' }),
    ];
    expect(renderPart(part({}, ...items))).toEqual([
      '[hymn]',
      "> Omis : &Ficta. Raison : règle de l'office ([Rule]) ; CR n. 1, CR n. 2b ; avis de la base : « Avis fictif ».",
      "> Omis (preces) : texte. Raison : règle de l'office ([Rule]).",
    ]);
  });

  test('titre d’un paragraphe ; partie vide dite vide', () => {
    const blocks = [
      { title: 'Titulus primus', items: [text('Textus.', source('Prima'))] },
      { title: 'Titulus alter', items: [] },
    ];
    expect(renderPart(part({ blocks }))).toEqual([
      '[hymn]',
      'Sources : horas/Commune/C0 [Prima]',
      '> Titre : Titulus primus',
      'Textus.',
      '> Titre : Titulus alter',
    ]);
    expect(renderPart(part())).toEqual(['[hymn]', "> Vide : le moteur n'a rendu ni texte ni omission."]);
  });

  test('--structure : psaumes, omissions, absences et sources, sans les textes ; --json aussi', () => {
    const items = [text('Textus.', source('Prima')), psalm({}), omission({ token: '&Ficta' }), absence];
    const mixed = part({}, ...items);
    expect(renderPart(mixed, true)).toEqual([
      '[hymn]',
      'Sources : horas/Commune/C0 [Prima] ; horas/Commune/C0 [Psalmus]',
      '> Psaume 4',
      "> Omis : &Ficta. Raison : règle de l'office ([Rule]).",
      '> ABSENT DE LA BASE : Sancti/Fictum [Lectio ficta].',
    ]);
    const { hour } = describeHourJson({ ...base, parts: [mixed] }, true);
    const { text: _said, ...bareText } = items[0] as HourTextPiece;
    const { text: _sung, ...barePsalm } = items[1] as HourPsalmPiece;
    expect([_said, _sung]).toEqual(['Textus.', 'Versus fictus.']);
    expect(hour.parts).toEqual([
      { ...mixed, blocks: [{ title: null, items: [bareText, barePsalm, ...items.slice(2)] }] },
    ]);
  });
});

describe('après les parties', () => {
  test('--explain : le choix de l’office, puis les textes, chacun sous son titre', () => {
    const [first, second] = base.office.explanation.steps;
    const hour = {
      ...base,
      office: { ...base.office, explanation: { steps: [first!], decisions: [] } },
      explanation: { steps: [second!], decisions: [] },
      parts: [SAID],
    };
    const input = { hour, data, settings, isPriest: false, structure: true };
    const lines = renderHour({ ...input, explain: true });
    const [office, texts] = ["Explication (office de l'heure) :", "Explication (textes de l'heure) :"];
    expect(lines.filter((line) => /^ {2}\d+\. /u.test(line))).toHaveLength(2);
    expect(lines.indexOf(office!)).toBeGreaterThan(lines.indexOf('[oration]'));
    expect(lines.indexOf(texts!)).toBeGreaterThan(lines.indexOf(office!));
    expect(renderStepPhrase(first!)).not.toBe(renderStepPhrase(second!));
    expect(lines[lines.indexOf(office!) + 1]).toContain(renderStepPhrase(first!));
    expect(lines[lines.indexOf(texts!) + 1]).toContain(renderStepPhrase(second!));
    expect(renderHour({ ...input, explain: false }).join('\n')).not.toContain('Explication');
  });

  test('note des numéros du Code : si une omission les cite, jamais pour un texte', () => {
    const cited = part({ omission: omission({ codeNumbers: ['3'] }) });
    expect(render([cited]).slice(-2)).toEqual(['', CODE_NUMBERS_NOTE]);
    expect(render([part({}, text('CR n. 3', source('Prima')))])).not.toContain(CODE_NUMBERS_NOTE);
  });
});
