// Petit Office de la Sainte Vierge (docs/office.md, section 12 ; lot L16) sur la base publique : d'une date aux huit heures,
// un exemple par formulaire et à chacune de leurs bornes. Les textes sont comparés à ceux de Divinum Officium par l'oracle
// (docs/fidelite.md) ; ici, ce que chaque heure prend et d'où. Aucun texte liturgique n'est écrit ici.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeHour,
  computeHour,
  computeHourOffice,
  computeLittleOffice,
  computeLittleOfficeHour,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  OFFICE_HOURS,
  openLittleOfficeContext,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
  type HourInput,
  type HourPart,
  type HourPartKey,
  type OfficeHour,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const INPUT: HourInput = {
  data: readCalendarData(database.rows),
  texts: createTextLookup(database.rows),
  settings: parseEngineSettings({}),
};
const DAYS_OF_2026 = Array.from({ length: 365 }, (_, index) => convertDayOfYearToDate(2026, index + 1));

const compute = (date: string, hour: OfficeHour): ComposedHour =>
  computeLittleOfficeHour(parseCivilDate(date), hour, INPUT);

const listItems = ({ parts }: ComposedHour, key?: HourPartKey) =>
  parts
    .filter((part) => key === undefined || part.key === key)
    .flatMap(({ blocks }) => blocks.flatMap(({ items }) => items));

const listPsalms = (hour: ComposedHour): string =>
  listItems(hour)
    .flatMap((item) => (item.kind === 'psalm' ? [item.psalm.number] : []))
    .join(' ');

/** Fichiers et sections des textes, sans les prières communes. */
const listSources = (hour: ComposedHour, key?: HourPartKey): readonly string[] => [
  ...new Set(
    listItems(hour, key).flatMap((item) =>
      'sources' in item ? item.sources.map(({ file, section }) => `${file} [${section}]`) : [],
    ),
  ),
];
const listOwnSources = (hour: ComposedHour, key: HourPartKey): string =>
  listSources(hour, key)
    .filter((source) => !source.startsWith('Psalterium/Common/'))
    .map((source) => source.replace('Commune/', ''))
    .join(', ');

const listRuleIds = ({ explanation }: ComposedHour): readonly string[] =>
  explanation.steps.map(({ ruleId }) => ruleId);

const listDecisions = ({ office, explanation }: ComposedHour): readonly string[] =>
  [...office.explanation.decisions, ...explanation.decisions].map(({ decisionId }) => decisionId);

/** Formulaire de chaque heure, dit une fois s'il est le même toute la journée ; « matin / soir » sinon. */
function describeFormularies(date: string): string {
  const files = OFFICE_HOURS.map((hour) => {
    const { office } = compute(date, hour);
    if (office.kind !== 'little-office') throw new Error('Ce n’est pas le Petit Office.');
    return office.file.replace('Commune/', '');
  });
  const daytime = new Set(files.slice(0, 6));
  const evening = new Set(files.slice(6));
  return [...new Set([[...daytime].join('+'), [...evening].join('+')])].join(' / ');
}

/** Ce qu'une journée a de propre : formulaires, psaumes et *Te Deum* de Matines, oraisons de Laudes et de Vêpres. */
function describeDay(date: string): readonly string[] {
  const matins = compute(date, 'matins');
  return [
    describeFormularies(date),
    listPsalms(matins),
    listRuleIds(matins).includes('matins.te-deum') ? 'Te Deum' : 'sans Te Deum',
    listOwnSources(compute(date, 'lauds'), 'oration'),
    listOwnSources(compute(date, 'vespers'), 'oration'),
  ];
}

const CHRISTMAS_PRAYER = 'Sancti/01-01 [Oratio]';
/** Oraison des secondes Vêpres : `[Oratio 3]` n'est dans aucun formulaire, et C12, C12N et C12Q n'ont pas `[Oratio]`. */
const COMMON_PRAYER = 'C11 [Oratio]';

describe('computeLittleOfficeHour', () => {
  test.each<[string, string, readonly string[]]>([
    ['un mercredi ordinaire', '2026-10-07', ['C12', '95 96 97', 'Te Deum', 'C12 [Oratio 2]', COMMON_PRAYER]],
    ['l’Avent', '2026-12-02', ['C12A', '95 96 97', 'sans Te Deum', 'C12A [Oratio]', 'C12A [Oratio]']],
    [
      'le 24 décembre : l’Avent jusqu’à None, Noël le soir',
      '2026-12-24',
      ['C12A / C12N', '8 18 23', 'sans Te Deum', 'C12A [Oratio]', `C12N [Oratio 1], ${CHRISTMAS_PRAYER}`],
    ],
    [
      'le 2 février, Noël jusqu’à Complies',
      '2026-02-02',
      ['C12N', '8 18 23', 'Te Deum', `C12N [Oratio 2], ${CHRISTMAS_PRAYER}`, COMMON_PRAYER],
    ],
    [
      'le 3 février, après la Septuagésime',
      '2026-02-03',
      ['C12Q', '44 45 86', 'sans Te Deum', 'C12Q [Oratio 2]', COMMON_PRAYER],
    ],
    [
      'le 3 février, avant la Septuagésime',
      '2025-02-03',
      ['C12', '8 18 23', 'Te Deum', 'C12 [Oratio 2]', COMMON_PRAYER],
    ],
    ['le Carême', '2026-03-04', ['C12Q', '95 96 97', 'sans Te Deum', 'C12Q [Oratio 2]', COMMON_PRAYER]],
    [
      'une fête de la Vierge après la Septuagésime : son Te Deum',
      '2026-02-11',
      ['C12Q', '95 96 97', 'Te Deum', 'C12Q [Oratio 2]', COMMON_PRAYER],
    ],
    [
      'le 24 mars : l’Annonciation dès ses premières Vêpres',
      '2026-03-24',
      ['C12Q / C12A', '44 45 86', 'sans Te Deum', 'C12Q [Oratio 2]', 'C12A [Oratio]'],
    ],
    ['le 25 mars', '2026-03-25', ['C12A', '95 96 97', 'Te Deum', 'C12A [Oratio]', 'C12A [Oratio]']],
    ['le temps pascal', '2026-04-22', ['C12', '95 96 97', 'Te Deum', 'C12 [Oratio 2]', COMMON_PRAYER]],
    // Bornes : l'office de l'heure décide, donc celui du lendemain aux premières Vêpres.
    [
      'la veille de l’Avent : l’Avent dès Vêpres',
      '2026-11-28',
      ['C12 / C12A', '95 96 97', 'Te Deum', 'C12 [Oratio 2]', 'C12A [Oratio]'],
    ],
    [
      'le 8 décembre, en Avent : le Te Deum de la fête',
      '2026-12-08',
      ['C12A', '44 45 86', 'Te Deum', 'C12A [Oratio]', 'C12A [Oratio]'],
    ],
    [
      'Noël : à ses secondes Vêpres, l’oraison du commun',
      '2026-12-25',
      ['C12N', '44 45 86', 'Te Deum', `C12N [Oratio 2], ${CHRISTMAS_PRAYER}`, COMMON_PRAYER],
    ],
    [
      'la veille de la Septuagésime : le Carême dès Vêpres',
      '2025-02-15',
      ['C12 / C12Q', '95 96 97', 'Te Deum', 'C12 [Oratio 2]', 'C12Q [Oratio 1]'],
    ],
    [
      'la Septuagésime avant le 2 février : Noël, sans son Te Deum',
      '2035-01-21',
      ['C12N', '8 18 23', 'sans Te Deum', `C12N [Oratio 2], ${CHRISTMAS_PRAYER}`, COMMON_PRAYER],
    ],
    [
      'le Samedi saint : le Carême jusqu’à Complies',
      '2026-04-04',
      ['C12Q', '95 96 97', 'sans Te Deum', 'C12Q [Oratio 2]', COMMON_PRAYER],
    ],
    ['Pâques', '2026-04-05', ['C12', '8 18 23', 'Te Deum', 'C12 [Oratio 2]', COMMON_PRAYER]],
    [
      'la veille de l’Annonciation transférée, dimanche in albis : rien d’elle, même à Vêpres',
      '2035-04-01',
      ['C12', '8 18 23', 'Te Deum', 'C12 [Oratio 2]', COMMON_PRAYER],
    ],
    [
      'l’Annonciation transférée après Pâques',
      '2035-04-02',
      ['C12A', '8 18 23', 'Te Deum', 'C12A [Oratio]', 'C12A [Oratio]'],
    ],
  ])('%s (%s)', (_, date, expected) => {
    expect(describeDay(date)).toEqual(expected);
  });

  // Les cantiques ont chez DO un numéro après 200 : 210 (trois enfants), 231, 232 et 233 (Évangile).
  test('les psaumes de chaque heure, les mêmes toute l’année hors de Matines', () => {
    const PSALMS = {
      lauds: '92 99 62 210 148 231',
      prime: '53 84 116',
      terce: '119 120 121',
      sext: '122 123 124',
      none: '125 126 127',
      vespers: '109 112 121 126 147 232',
      compline: '128 129 130 233',
    } as const;
    for (const date of ['2026-02-02', '2026-03-04', '2026-03-25', '2026-04-22', '2026-10-07', '2026-12-24']) {
      for (const [hour, psalms] of Object.entries(PSALMS)) {
        expect(listPsalms(compute(date, hour as OfficeHour)), `${date} ${hour}`).toBe(psalms);
      }
    }
    const week = ['04', '05', '06', '07', '08', '09', '10'].map((day) =>
      listPsalms(compute(`2026-10-${day}`, 'matins')),
    );
    const [first, second, third] = ['8 18 23', '44 45 86', '95 96 97'];
    expect(week).toEqual([first, first, second, third, first, second, third]);
  });

  test.each(OFFICE_HOURS)(
    '%s de chaque jour de 2026 : entière, sans absence ni mémoire, rien qui vienne de l’office du jour',
    (hour) => {
      const problems = DAYS_OF_2026.flatMap((date) => {
        const composed = computeLittleOfficeHour(date, hour, INPUT);
        const { parts } = composed;
        const foreign = listSources(composed).filter(
          (source) =>
            !/^(?:Commune\/C1[012][ANQ]? |Psalterium\/|Ordinarium\/|Sancti\/01-01 \[Oratio\])/u.test(source),
        );
        return [
          ...parts.flatMap(({ key, isAssembled }) => (isAssembled ? [] : [`${key} pas assemblée`])),
          ...listItems(composed).flatMap(({ kind }) => (kind === 'absence' ? ['texte absent'] : [])),
          ...parts.flatMap(({ key, omission }) =>
            key === 'commemorations' || (key === 'preces' && omission === null) ? [key] : [],
          ),
          ...foreign,
          ...(listItems(composed).length === 0 ? ['vide'] : []),
        ].map((problem) => `${formatCivilDate(date)} : ${problem}`);
      });
      expect(problems).toEqual([]);
    },
    300_000,
  );

  // Changent seulement : l'antienne du cantique, que la base écrit pour ce temps ; l'antienne finale de la Vierge, à Complies ;
  // et, dans l'octave de Pâques, « Benedicámus Dómino » de Laudes et de Vêpres, comme à l'office du jour.
  test('temps pascal : les textes du temps ordinaire, sans un « Allelúja » de plus', () => {
    // Complies s'écrivent en entier : leurs parties n'ont que leur titre.
    const hasSeasonalText = ({ key, title }: HourPart): boolean =>
      key === 'gospel-canticle' || /^(?:Canticum|Antiphona finalis)/u.test(title ?? '');
    // Le texte seul : une partie de Complies cite toutes les sources de l'heure.
    const readItem = (item: ReturnType<typeof listItems>[number]) => ('text' in item ? item.text : item);
    const readOthers = (date: string, hour: OfficeHour, others: readonly HourPartKey[]) =>
      compute(date, hour)
        .parts.filter((part) => !hasSeasonalText(part) && !others.includes(part.key))
        .map(({ title, blocks }) => [title, ...blocks.flatMap(({ items }) => items.map(readItem))]);
    const DAYS: readonly (readonly [string, string, readonly HourPartKey[]])[] = [
      ['2026-04-07', '2026-07-07', ['conclusion']],
      ['2026-04-22', '2026-07-08', []],
      ['2026-05-28', '2026-07-09', []],
    ];
    for (const [paschal, ordinary, others] of DAYS) {
      for (const hour of OFFICE_HOURS) {
        const expected = readOthers(ordinary, hour, others);
        expect(readOthers(paschal, hour, others), `${paschal} ${hour}`).toEqual(expected);
      }
    }
    expect(listSources(compute('2026-04-07', 'lauds'), 'conclusion')).toContain(
      'Psalterium/Common/Prayers [Alleluia Duplex]',
    );
    expect(listOwnSources(compute('2026-04-22', 'vespers'), 'gospel-canticle')).toContain(
      'C10 [Ant 1_Pasch]',
    );
  });

  // L'office du jour ne passe pas dans le Petit Office ; le temps, si.
  test('de la Septuagésime à Pâques : aucun « Allelúja », « Laus tibi » au début de chaque heure', () => {
    const countLines = (date: string, pattern: RegExp) =>
      OFFICE_HOURS.map(
        (hour) =>
          listItems(compute(date, hour)).filter((item) => 'text' in item && pattern.test(item.text)).length,
      );
    const NONE = OFFICE_HOURS.map(() => 0);
    const ONCE = OFFICE_HOURS.map(() => 1);
    // Sous le formulaire de Noël, du Carême et de l'Avent (Annonciation) ; le Samedi saint compris.
    for (const date of ['2035-01-21', '2026-03-04', '2026-03-25', '2026-04-04']) {
      expect(countLines(date, /allel[uú]/iu), date).toEqual(NONE);
      expect(countLines(date, /Laus tibi, D/u), date).toEqual(ONCE);
    }
    expect(countLines('2026-10-07', /Laus tibi, D/u)).toEqual(NONE);
    // La veille de la Septuagésime, Vêpres disent encore « Allelúja » ; Complies, non.
    expect(countLines('2025-02-15', /Laus tibi, D/u)).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
  });

  // `C12A` écrit « (Allelúja.) » à la fin de ses antiennes : le temps pascal seul le dit.
  test('formulaire de l’Avent : l’« Allelúja » entre parenthèses, après Pâques seulement', () => {
    const hasAlleluia = (date: string, hour: OfficeHour) =>
      compute(date, hour)
        .parts.filter(({ key }) => key === 'psalmody' || key === 'nocturns')
        .flatMap(({ blocks }) => blocks.flatMap(({ items }) => items))
        .some((item) => 'text' in item && /allel[uú]/iu.test(item.text));
    for (const hour of ['matins', 'lauds', 'vespers'] as const) {
      expect(hasAlleluia('2035-04-02', hour), hour).toBe(true);
      expect(hasAlleluia('2026-12-02', hour), hour).toBe(false);
      expect(hasAlleluia('2026-03-25', hour), hour).toBe(false);
    }
  });

  test('triduum : aucun psaume n’a son Glória Patri ; le mercredi saint, encore', () => {
    const listDoxologies = (date: string) => [
      ...new Set(
        OFFICE_HOURS.flatMap((hour) =>
          listItems(compute(date, hour)).flatMap((item) =>
            // 210, cantique des trois enfants : jamais de Glória Patri.
            item.kind === 'psalm' && item.psalm.number !== 210 ? [item.doxology] : [],
          ),
        ),
      ),
    ];
    for (const date of ['2026-04-02', '2026-04-03', '2026-04-04']) {
      expect(listDoxologies(date), date).toEqual(['none']);
    }
    expect(listDoxologies('2026-04-01')).toEqual(['gloria']);
  });

  // La marque « {:S-…:} » de la base nomme l'antienne.
  test.each([
    ['2026-12-02', 'AlmaRedemptoris'],
    ['2026-02-04', 'AveRegina'],
    ['2026-04-22', 'ReginaCaeli'],
    ['2026-10-07', 'SalveRegina'],
  ])('Complies du %s : l’antienne finale du temps, %s', (date, name) => {
    const last = compute(date, 'compline').parts.at(-1)!;
    expect(last.title).toBe('Antiphona finalis B.M.V.');
    const [antiphon] = last.blocks.flatMap(({ items }) => items);
    expect(antiphon !== undefined && 'text' in antiphon && antiphon.text).toContain(`{:S-${name}:}`);
  });

  // Verset du nocturne. DO y met, à tout office, celui de la vigile de Noël (`sm` l. 439-443) ; aux octaves de Pâques et de la
  // Pentecôte, le premier de la liste (l. 445-449) ; sinon le dernier. Les trois du formulaire ont le même texte.
  test.each([
    ['2026-12-24', 'Psalterium/Psalmi/Psalmi matutinum', 'Nat24 Versum'],
    ['2026-04-04', 'Commune/C12Q', 'Nocturn 3 Versum'],
    ['2026-04-05', 'Commune/C12', 'Nocturn 1 Versum'],
    ['2026-04-08', 'Commune/C12', 'Nocturn 1 Versum'],
    ['2026-04-12', 'Commune/C12', 'Nocturn 3 Versum'],
    ['2026-05-23', 'Commune/C12', 'Nocturn 3 Versum'],
    ['2026-05-24', 'Commune/C12', 'Nocturn 1 Versum'],
    ['2026-05-30', 'Commune/C12', 'Nocturn 1 Versum'],
    ['2026-05-31', 'Commune/C12', 'Nocturn 3 Versum'],
  ])('Matines du %s : verset de %s [%s], comme DO', (date, file, section) => {
    const sources = listItems(compute(date, 'matins'), 'nocturns').flatMap((item) =>
      'sources' in item ? item.sources.filter((source) => / Versum$/u.test(source.section)) : [],
    );
    expect(sources).toContainEqual(expect.objectContaining({ file, section }));
    expect(new Set(sources.map((source) => source.section))).toEqual(new Set([section]));
  });

  // Mercredi des Quatre-Temps de Carême : le temps les demande, et l'office du jour les dit.
  test.each(['lauds', 'vespers'] as const)(
    '%s : preces omises par l’office même, jamais par le temps',
    (hour) => {
      const readOmission = ({ parts }: ComposedHour) => parts.find(({ key }) => key === 'preces')?.omission;
      expect(readOmission(compute('2026-02-25', hour))).toMatchObject({ reason: 'office', codeNumbers: [] });
      expect(readOmission(computeHour(parseCivilDate('2026-02-25'), hour, INPUT))).toBeNull();
    },
  );

  // DO garde l'Écriture du jour à la place de la mémoire (`hc` l. 1896-1897) ; sa règle fait dire ici les litanies des Rogations
  // (`sp` l. 360-364). Question ouverte : `aprilRogationLitanies`.
  test('lundi des Rogations en avril : litanies à l’office du jour et au Petit Office, comme DO', () => {
    const date = parseCivilDate('2035-04-30');
    const listKeys = ({ parts }: ComposedHour) => parts.map(({ key }) => key);
    expect(listKeys(computeHour(date, 'lauds', INPUT))).toContain('litany');
    const lauds = compute('2035-04-30', 'lauds');
    expect(listKeys(lauds)).toContain('litany');
    expect(listDecisions(lauds)).toEqual(['aprilRogationLitanies']);
    const overrides = { aprilRogationLitanies: 'none-in-office' };
    const input = { ...INPUT, settings: parseEngineSettings({ overrides }) };
    expect(listKeys(computeLittleOfficeHour(date, 'lauds', input))).not.toContain('litany');
    // Litanies majeures : DO ne les dit pas à un office votif (`sp` l. 346-352).
    expect(listKeys(compute('2035-04-25', 'lauds'))).not.toContain('litany');
  });

  test('les deux questions du registre : consultées les jours où elles se posent, et ces jours seulement', () => {
    const listDays = (decisionId: string, hour: OfficeHour) =>
      DAYS_OF_2026.filter((date) =>
        listDecisions(computeLittleOfficeHour(date, hour, INPUT)).includes(decisionId),
      ).map((date) => formatCivilDate(date).slice(5));
    const vespers = listDays('littleOfficeChristmasVespersPrayer', 'vespers');
    expect([vespers.length, vespers[32], vespers[33], vespers.at(-1)]).toEqual([
      41,
      '02-02',
      '12-24',
      '12-31',
    ]);
    expect(listDays('littleOfficeTeDeum', 'matins')).toEqual(['02-02', '02-11', '03-25', '12-08']);
  }, 300_000);

  // Nombres écrits au registre (`appliesOn`) et à docs/office.md, section 12.
  test('les deux questions du registre, 2020-2050 : ses nombres de jours', () => {
    const teDeumDays = new Map<string, number>();
    const evenings = new Map<string, number>();
    const add = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
    const { data, settings } = INPUT;
    const open = (date: ReturnType<typeof convertDayOfYearToDate>, hour: OfficeHour) =>
      computeLittleOffice(computeHourOffice(date, hour, data, settings), data, settings);
    for (let year = 2020; year <= 2050; year += 1) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
        const date = convertDayOfYearToDate(year, dayOfYear);
        const day = formatCivilDate(date).slice(5);
        const matins = open(date, 'matins');
        if (matins.explanation.decisions.some(({ decisionId }) => decisionId === 'littleOfficeTeDeum')) {
          add(teDeumDays, /^0[34]-/u.test(day) ? 'Annonciation' : day);
          if (matins.week.startsWith('Pasc')) add(teDeumDays, 'dont après Pâques');
        }
        const vespers = open(date, 'vespers');
        if (vespers.file !== 'Commune/C12N') continue;
        const composed = composeHour(openLittleOfficeContext(vespers, INPUT));
        if (listDecisions(composed).includes('littleOfficeChristmasVespersPrayer')) {
          add(evenings, vespers.side === 1 ? 'premières Vêpres' : 'secondes Vêpres');
        }
      }
    }
    expect(Object.fromEntries(teDeumDays)).toEqual({
      '02-02': 13,
      '02-11': 15,
      Annonciation: 31,
      'dont après Pâques': 8,
      '12-08': 31,
    });
    expect(Object.fromEntries(evenings)).toEqual({ 'premières Vêpres': 227, 'secondes Vêpres': 1044 });
    expect(getRubricDecision('littleOfficeTeDeum').appliesOn).toMatchObject({
      expectedCount: 13 + 15 + 31 + 31,
    });
    expect(getRubricDecision('littleOfficeChristmasVespersPrayer').appliesOn).toMatchObject({
      expectedCount: 227 + 1044,
    });
  }, 300_000);

  test('chaque étape de l’explication se dit en entier', () => {
    const phrases = ['2026-02-11', '2026-04-22', '2026-12-24'].flatMap((date) =>
      OFFICE_HOURS.flatMap((hour) => {
        const { office, explanation } = compute(date, hour);
        return [...office.explanation.steps, ...explanation.steps].map(({ ruleId, parameters }) =>
          getRuleCatalogueEntry(ruleId).summary.replace(/\{(\w+)\}/gu, (placeholder, name: string) =>
            String(parameters[name] ?? placeholder),
          ),
        );
      }),
    );
    expect(phrases.filter((phrase) => /\{\w+\}/u.test(phrase))).toEqual([]);
    expect(phrases.some((phrase) => phrase.includes('formulaire de Noël (Commune/C12N)'))).toBe(true);
  });

  test('l’office du jour reste le sien', () => {
    const date = parseCivilDate('2026-10-07');
    const before = computeHour(date, 'vespers', INPUT);
    compute('2026-10-07', 'vespers');
    expect(computeHour(date, 'vespers', INPUT)).toEqual(before);
    expect(before.office).toMatchObject({ kind: 'day', file: 'Sancti/10-07' });
  });
});
