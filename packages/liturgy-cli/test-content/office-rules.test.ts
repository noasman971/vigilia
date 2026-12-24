// Mots de la [Rule] que lit l'office (lot L3 ; ADR 0010, 5.2 ; docs/office.md, section 11), sur la base publique.
// Lecture fermée : aucune ligne inconnue dans la règle d'un gagnant, d'un commun, d'un office commémoré ou d'un fichier
// du temporal, 2020-2050. Un exemple, sur un jour réel, pour chaque ligne des tableaux 11.1 à 11.4 : le test lit ces
// tableaux, et une ligne ajoutée sans exemple échoue. Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeDayInDomain,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  createOccurrenceInput,
  formatCivilDate,
  parseCivilDate,
  parseRuleLines,
  readOfficeString,
  type CivilDate,
  type EngineSettings,
  type RuleLines,
} from '@vigilia/liturgy-engine';
// Pas encore dans l'index du moteur, fichier commun aux lots : à y prendre après la fusion.
import { readHourRules } from '../../liturgy-engine/src/office/hour-rules.ts';
import { omitsSection, readOfficeRule, RULE_WORDS } from '../../liturgy-engine/src/office/office-rule.ts';
import type { OfficeRule } from '../../liturgy-engine/src/office/office-types.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);

const FIDELITY: EngineSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT: EngineSettings = { policy: 'current', overrides: {} };

type RuleSource = 'office' | 'commune' | 'commemoration' | 'temporal';

interface ReadRule {
  readonly source: RuleSource;
  readonly file: string;
  /** `null` : le fichier n'a pas d'en-tête (`officestring` ne rend rien). */
  readonly rule: RuleLines | null;
}

/** Fichiers d'un commun : `C4` devient `Commune/C4` ; sa forme pascale `p`, si elle existe, se lit aussi. */
function listCommuneFiles(name: string): readonly string[] {
  if (!/^C\d/.test(name)) return [name];
  const paschal = `Commune/${name}p`;
  return data.headers.has(`horas:${paschal}`) ? [`Commune/${name}`, paschal] : [`Commune/${name}`];
}

/** Règles que l'office d'un jour peut lire : gagnant, commun, offices commémorés, fichier du temporal. */
function readDayRules(date: CivilDate, settings: EngineSettings): readonly ReadRule[] {
  const recorder = createExplanationRecorder();
  const { candidates, precedence } = computeDayInDomain(date, 'horas', data, { settings, recorder });
  const input = createOccurrenceInput(candidates, data, { settings, recorder });
  const read = (source: RuleSource, file: string): ReadRule => ({
    source,
    file,
    rule: readOfficeString(file, input)?.rule ?? null,
  });
  const { sanctoral, temporal } = candidates;
  // Les mémoires que l'occurrence écarte se lisent aussi : une option du registre peut les garder.
  const commemorated = [
    ...precedence.commemorations,
    ...sanctoral.commemorations,
    ...[precedence.retainedCommemoration, sanctoral.file].filter((file) => file !== null),
  ].filter((file) => file !== '');
  return [
    { source: 'office', file: precedence.winnerFile ?? '', rule: precedence.rule },
    ...(precedence.commune === null ? [] : listCommuneFiles(precedence.commune.name)).map((file) =>
      read('commune', file),
    ),
    ...commemorated.map((file) => read('commemoration', file)),
    ...(temporal.file === null || temporal.file === '' ? [] : [read('temporal', temporal.file)]),
  ];
}

/** Fichiers cités par le calendrier qui n'ont aucun en-tête dans l'office : pas de règle à lire. */
const FILES_WITHOUT_HEADERS: readonly string[] = [
  'Sancti/../Commune/Propaganda',
  'Sancti/X-X',
  'Sancti/X/X',
  'Tempora/Nat06',
  'Tempora/Nat25',
];

describe('lecture fermée, 2020-2050', () => {
  test.each([
    ['divinum-officium', FIDELITY],
    ['current', CURRENT],
  ])(
    'aucune ligne inconnue : gagnant, commun, offices commémorés, temporal (%s)',
    { timeout: 180_000 },
    (_name, settings) => {
      const unknown = new Map<string, string>();
      const checkedTexts = new Set<string>();
      const checkedFiles: Record<RuleSource, Set<string>> = {
        office: new Set(),
        commune: new Set(),
        commemoration: new Set(),
        temporal: new Set(),
      };
      const withoutHeaders = new Set<string>();
      for (let year = 2020; year <= 2050; year += 1) {
        for (let day = 1; day <= countDaysInYear(year); day += 1) {
          const date = convertDayOfYearToDate(year, day);
          for (const { source, file, rule } of readDayRules(date, settings)) {
            if (rule === null) {
              withoutHeaders.add(file);
              continue;
            }
            checkedFiles[source].add(file);
            if (checkedTexts.has(rule.text)) continue;
            checkedTexts.add(rule.text);
            for (const line of readOfficeRule(rule).unknownWords)
              unknown.set(line, `${file}, ${formatCivilDate(date)}`);
          }
        }
      }
      expect(Object.fromEntries(unknown)).toEqual({});
      // Le contrôle n'est pas vide, et un fichier sans en-tête ne passe pas en silence.
      for (const [source, files] of Object.entries(checkedFiles))
        expect(files.size, source).toBeGreaterThan(20);
      // Selon les options du registre, un de ces fichiers peut ne pas être lu ; aucun autre ne doit manquer.
      expect([...withoutHeaders].filter((file) => !FILES_WITHOUT_HEADERS.includes(file))).toEqual([]);
    },
  );

  test('toute la base : les seules lignes inconnues sont celles que docs/office.md, 11.5, laisse exprès', () => {
    const unknown: Record<string, string[]> = {};
    const lines = new Set<string>();
    for (const { domain, file, sections } of data.headers.values()) {
      if (domain !== 'horas') continue;
      for (const { text, isDayDependent } of sections.get('Rule') ?? []) {
        for (const line of text.split('\n')) lines.add(line);
        // Un texte qui garde des renvois ou des conditions ne se lit qu'un jour donné : test précédent.
        if (isDayDependent) continue;
        for (const line of readOfficeRule(parseRuleLines(text)).unknownWords)
          (unknown[line] ??= []).push(file);
      }
    }
    expect(unknown).toEqual({
      'Gloria responsory': ['Tempora/Quad5-5'],
      'Psalmi ex Psalterio': ['Sancti/Bavaria/Passaviensis/01-02'],
    });
    // Et la liste ne garde aucun mot que la base n'a pas.
    const clean = [...lines].map((line) => line.replace(/\(rubrica[^)]*\)$/, '').replace(/[;\s]+$/, ''));
    expect(
      RULE_WORDS.filter(({ pattern }) => !clean.some((line) => pattern.test(line))).map(({ pattern }) =>
        String(pattern),
      ),
    ).toEqual([]);
  });
});

interface Example {
  /** Première cellule de la ligne du tableau. */
  readonly row: string;
  /** Jour, ou fichier quand aucun office du jour ne porte le mot en 2020-2050. */
  readonly at: string;
  readonly source: RuleSource | 'file';
  /** Ligne de la règle, telle que la base la donne. */
  readonly line: string;
  readonly read: (rule: OfficeRule) => unknown;
  readonly expected: unknown;
}

const example = (
  row: string,
  [at, source, line]: readonly [string, Example['source'], string],
  read: Example['read'],
  expected: unknown,
): Example => ({ row, at, source, line, read, expected });

const MATINS_EXAMPLES: readonly Example[] = [
  example('`9 lectiones`', ['2026-01-06', 'office', '9 lectiones'], (r) => r.matins.hasNineLessons, true),
  example(
    '`9 lectiones 1960`',
    ['2026-04-02', 'office', '9 lectiones 1960'],
    (r) => r.matins.forcesNineLessons,
    true,
  ),
  example(
    '`Votive nocturn`',
    ['Commune/C12', 'file', 'Votive nocturn'],
    (r) => r.matins.isVotiveNocturn,
    true,
  ),
  example(
    '`Ant Matutinum <n> special`',
    ['2026-12-28', 'office', 'Ant Matutinum 11 special'],
    (r) => r.matins.specialAntiphonNumber,
    11,
  ),
  example(
    '`Ant Matutinum <n> special`',
    ['2026-03-25', 'office', 'Ant Matutinum 12 special'],
    (r) => r.matins.specialAntiphonNumber,
    12,
  ),
  example('`Invit2`', ['2026-02-01', 'office', 'Invit2'], (r) => r.matins.hasSecondInvitatoryForm, true),
  example(
    '`Quorum Festum`',
    ['2026-07-10', 'office', 'Quorum Festum'],
    (r) => r.matins.hasPluralBlessing,
    true,
  ),
  example(
    '`Limit Benedictio`',
    ['2026-04-02', 'office', 'Limit Benedictiones Oratio'],
    (r) => r.matins.hasNoBlessings,
    true,
  ),
  example(
    '`Special Lectio 3`',
    ['2026-01-03', 'commune', 'Special Lectio 3'],
    (r) => r.matins.specialLesson,
    3,
  ),
  example(
    '`Lectio1 tempora`, `Lectio1 TempNat`, `Lectio1 OctNat`',
    ['2026-01-07', 'office', 'Lectio1 tempora'],
    (r) => r.matins.firstLesson,
    'tempora',
  ),
  example(
    '`Lectio1 tempora`, `Lectio1 TempNat`, `Lectio1 OctNat`',
    ['2026-01-01', 'office', 'Lectio1 TempNat'],
    (r) => r.matins.firstLesson,
    'christmas-season',
  ),
  example(
    '`Lectio1 tempora`, `Lectio1 TempNat`, `Lectio1 OctNat`',
    ['2026-12-27', 'office', 'Lectio1 OctNat'],
    (r) => r.matins.firstLesson,
    'christmas-octave',
  ),
  example(
    '`Lectio1 Quad`, `Lectio1 QT`',
    ['2026-04-13', 'office', 'Lectio1 Quad'],
    (r) => r.matins.firstNocturnOnlyIn,
    'lent',
  ),
  example(
    '`Lectio1 Quad`, `Lectio1 QT`',
    ['Sancti/Bavaria/Passaviensis/12-23-Hartmannus', 'file', 'Lectio1 QT'],
    (r) => r.matins.firstNocturnOnlyIn,
    'ember-days',
  ),
  example(
    '`in <n> Nocturno Lectiones ex … (in <m> loco)`',
    ['2026-01-21', 'office', 'in 1 Nocturno Lectiones ex Commune in 2 loco'],
    (r) => r.matins.lessonsFromCommune,
    [{ nocturn: 1, commune: null, place: 2 }],
  ),
  example(
    '`in <n> Nocturno Lectiones ex … (in <m> loco)`',
    ['2027-11-22', 'office', 'in 1 Nocturno Lectiones ex Commune 1 loco'],
    (r) => r.matins.lessonsFromCommune,
    [{ nocturn: 1, commune: null, place: null }],
  ),
  // Commun nommé : dans un propre local seulement.
  example(
    '`in <n> Nocturno Lectiones ex … (in <m> loco)`',
    ['Sancti/Bavaria/10-T2oct', 'file', 'In 2 Nocturno Lectiones ex C8 in 2 loco'],
    (r) => r.matins.lessonsFromCommune[0],
    { nocturn: 2, commune: 'C8', place: 2 },
  ),
  example(
    '`scriptura1960`',
    ['2026-07-22', 'office', 'scriptura1960'],
    (r) => r.matins.usesOccurringScripture,
    true,
  ),
  example(
    '`Responsory Feria`',
    ['2026-06-23', 'office', 'Responsory Feria'],
    (r) => r.matins.hasFerialResponsories,
    true,
  ),
  example(
    '`Feria Te Deum`, `no Te Deum`',
    ['2026-01-02', 'office', 'Feria Te Deum'],
    (r) => r.matins.teDeum,
    'forced',
  ),
  example(
    '`Feria Te Deum`, `no Te Deum`',
    ['2026-06-23', 'office', 'no Te Deum'],
    (r) => r.matins.teDeum,
    'omitted',
  ),
  // Reports de l'Écriture : reconnus, pas portés. Aucun champ ne les donne.
  example(
    '`StJamesRule=`, `Initia cum Responsory`',
    ['2026-05-11', 'office', 'StJamesRule=Jas'],
    (r) => r.unknownWords,
    [],
  ),
  example(
    '`StJamesRule=`, `Initia cum Responsory`',
    ['2026-06-01', 'temporal', 'Initia cum responsory'],
    (r) => r.unknownWords,
    [],
  ),
];

const PSALM_EXAMPLES: readonly Example[] = [
  example(
    '`Psalmi Dominica`',
    ['2026-01-01', 'office', 'Psalmi Dominica'],
    (r) => [r.majorHourPsalms, r.minorHourPsalms],
    ['sunday', 'sunday'],
  ),
  example(
    '`Psalmi minores Dominica`',
    ['2026-04-02', 'office', 'Psalmi minores Dominica'],
    (r) => [r.majorHourPsalms, r.minorHourPsalms],
    ['season', 'sunday'],
  ),
  example(
    '`Antiphonas horas`',
    ['2026-01-01', 'office', 'Antiphonas Horas'],
    (r) => r.minorHourAntiphons,
    'lauds',
  ),
  example(
    '`Minores sine Antiphona`',
    ['2026-04-05', 'office', 'Minores sine Antiphona'],
    (r) => r.minorHourAntiphons,
    'none',
  ),
  ...['2026-10-02', '2026-10-24'].map((day) =>
    example(
      '`Horas1960 feria`',
      [day, 'office', 'Horas1960 feria'],
      (r) => [r.majorHourPsalms, r.minorHourPsalms],
      ['sunday', 'feria'],
    ),
  ),
  example('`Prima=53`', ['2026-05-31', 'office', 'Prima=53'], (r) => r.hasPsalm53AtPrime, true),
  example('`Laudes 2`', ['2026-06-23', 'office', 'Laudes 2'], (r) => r.hasSecondLaudsScheme, true),
  example(
    '`Psalm5 Vespera=<n>`, `Psalm5 Vespera3=<n>`, `no Psalm5`',
    ['2026-01-06', 'office', 'Psalm5 Vespera=116'],
    (r) => r.fifthVespersPsalm.psalm,
    116,
  ),
  example(
    '`Psalm5 Vespera=<n>`, `Psalm5 Vespera3=<n>`, `no Psalm5`',
    ['2026-01-06', 'office', 'Psalm5 Vespera3=113'],
    (r) => r.fifthVespersPsalm.secondVespersPsalm,
    113,
  ),
  example(
    '`Psalm5 Vespera=<n>`, `Psalm5 Vespera3=<n>`, `no Psalm5`',
    ['2026-12-26', 'office', 'no Psalm5'],
    (r) => r.fifthVespersPsalm.isIgnored,
    true,
  ),
];

const PART_EXAMPLES: readonly Example[] = [
  example(
    '`Omit …`, `Omit ad Matutinum …`',
    ['2026-12-11', 'office', 'Omit Preces'],
    (r) => [omitsSection(r, 'Preces', 'lauds'), omitsSection(r, 'Hymnus', 'matins')],
    [true, false],
  ),
  example(
    '`Omit …`, `Omit ad Matutinum …`',
    ['2026-01-06', 'office', 'Omit ad Matutinum Incipit Invitatorium Hymnus'],
    (r) => [omitsSection(r, 'Hymnus', 'matins'), omitsSection(r, 'Hymnus', 'lauds')],
    [true, false],
  ),
  example(
    '`Capitulum Versum 2` (seul, « ad Laudes tantum », « ad Laudes et Vesperas »)',
    ['2026-04-05', 'office', 'Capitulum Versum 2'],
    (r) => r.chapterReplacement,
    'all-hours',
  ),
  example(
    '`Capitulum Versum 2` (seul, « ad Laudes tantum », « ad Laudes et Vesperas »)',
    ['2026-04-02', 'office', 'Capitulum Versum 2 ad Laudes tantum'],
    (r) => r.chapterReplacement,
    'lauds',
  ),
  example(
    '`Capitulum Versum 2` (seul, « ad Laudes tantum », « ad Laudes et Vesperas »)',
    ['2026-11-02', 'office', 'Capitulum Versum 2 ad Laudes et Vesperas'],
    (r) => r.chapterReplacement,
    'lauds-and-vespers',
  ),
  example(
    '`Special Conclusio`',
    ['2026-11-02', 'office', 'Special Conclusio'],
    (r) => r.hasSpecialConclusion,
    true,
  ),
  example(
    '`Requiem gloria`',
    ['2026-11-02', 'office', 'Requiem gloria'],
    (r) => r.hasRequiemInsteadOfGloria,
    true,
  ),
  example(
    '`Limit … Oratio`',
    ['2026-04-02', 'office', 'Limit Benedictiones Oratio'],
    (r) => r.oration.isLimited,
    true,
  ),
  example('`Ave only`', ['Commune/C12', 'file', 'Ave only'], (r) => r.hasOnlyAveAtOpening, true),
  example('`ex C9`', ['2026-11-02', 'office', 'ex C9'], (r) => r.omitsPretiosa, true),
  // S. Joachim, avec « mtv », et S. Damase, sans : l'hymne changé vaut pour les deux.
  example(
    '`C4…`, `C5…`, dans toute ligne',
    ['2027-08-16', 'office', 'ex C5;mtv'],
    (r) => r.usesConfessorHymn,
    true,
  ),
  example(
    '`C4…`, `C5…`, dans toute ligne',
    ['2026-10-02', 'office', 'vide C4'],
    (r) => r.usesConfessorHymn,
    true,
  ),
  example(
    '`Preces feriales`',
    ['2026-09-23', 'office', 'Preces Feriales'],
    (r) => r.allowsFerialPreces,
    true,
  ),
  example('`Laudes Litania`', ['2026-04-25', 'office', 'Laudes Litania'], (r) => r.hasLitanyAtLauds, true),
  example('`Laudes Litania`', ['2026-05-11', 'temporal', 'Laudes Litania'], (r) => r.hasLitanyAtLauds, true),
  example('`Doxology=<temps>`', ['2026-01-06', 'office', 'Doxology=Epi'], (r) => r.doxology, 'Epi'),
];

const ORATION_EXAMPLES: readonly Example[] = [
  example(
    '`Oratio Dominica`',
    ['2026-01-19', 'office', 'Oratio Dominica'],
    (r) => r.oration.hasSundayCollect,
    true,
  ),
  example(
    '`Oratio Dominica`',
    ['2026-12-11', 'commemoration', 'Oratio Dominica'],
    (r) => r.oration.hasSundayCollect,
    true,
  ),
  example(
    '`Infra octavam Epiphaniæ Domini`',
    ['2026-01-12', 'office', 'Infra octavam Epiphaniæ Domini'],
    (r) => r.oration.isWithinEpiphanyOctave,
    true,
  ),
  example(
    '`Sub unica conc`',
    ['2026-06-30', 'office', 'Sub unica concl'],
    (r) => r.oration.hasSingleConclusion,
    true,
  ),
  example(
    '`Omit … Commemoratio`',
    ['2026-04-06', 'office', 'Omit Hymnus Preces Suffragium Commemoratio'],
    (r) => r.oration.omitsAllCommemorations,
    true,
  ),
  example(
    '`no commemoratio`',
    ['2026-01-01', 'office', 'no commemoratio'],
    (r) => r.oration.hasNoCommemoration,
    true,
  ),
  example(
    '`nocomm1960`',
    ['2026-06-01', 'office', 'nocomm1960'],
    (r) => r.oration.ignoresOwnCommemoration,
    true,
  ),
  example(
    '`No Sunday commemoratio`',
    ['2026-01-11', 'office', 'No Sunday Commemoratio'],
    (r) => [r.oration.hasNoSundayCommemoration, r.oration.hasNoCommemoration],
    [true, false],
  ),
  // Lus par l'occurrence et la concurrence, sur les lignes de la règle : `OfficeRule` les reconnaît, sans champ.
  ...(
    [
      ['2026-12-24', 'Tempora none'],
      ['2026-08-06', 'Festum Domini'],
      ['2026-04-06', 'no prima vespera'],
      ['2026-04-11', 'No secunda Vespera'],
    ] as const
  ).map(([day, line]) =>
    example(
      '`Tempora none`, `Festum Domini`, `No prima vespera`, `No secunda Vespera`',
      [day, 'office', line],
      (r) => r.unknownWords,
      [],
    ),
  ),
];

const EXAMPLES = [...MATINS_EXAMPLES, ...PSALM_EXAMPLES, ...PART_EXAMPLES, ...ORATION_EXAMPLES];

function findRules({ at, source }: Example): readonly RuleLines[] {
  if (source !== 'file') {
    return readDayRules(parseCivilDate(at), FIDELITY)
      .filter((read) => read.source === source)
      .flatMap(({ rule }) => (rule === null ? [] : [rule]));
  }
  const variants = data.headers.get(`horas:${at}`)?.sections.get('Rule') ?? [];
  return variants.map(({ text }) => parseRuleLines(text));
}

describe('un exemple réel pour chaque mot', () => {
  test.each(EXAMPLES.map((each) => [each.line, each.at, each] as const))('« %s » : %s', (line, _at, each) => {
    const rules = findRules(each).filter((rule) =>
      rule.text.split('\n').some((text) => text.replace(/;$/, '') === line),
    );
    expect(rules, 'règle qui porte la ligne').not.toEqual([]);
    for (const rule of rules) expect(each.read(readOfficeRule(rule))).toEqual(each.expected);
  });

  test('chaque ligne des tableaux 11.1 à 11.4 de docs/office.md a un exemple, et rien de plus', () => {
    const document = readFileSync(new URL('../../../docs/office.md', import.meta.url), 'utf8');
    const start = document.indexOf('### 11.1 ');
    const tables = document.slice(start, document.indexOf('### 11.5 ', start));
    const rows = [...tables.matchAll(/^\| (.+?) \| .*\|\r?$/gm)]
      .map(([, cell]) => cell)
      .filter((cell) => cell !== 'Mot');
    expect(rows.length).toBeGreaterThan(30);
    expect([...new Set(EXAMPLES.map(({ row }) => row))].sort()).toEqual([...rows].sort());
  });
});

describe('la bonne règle, parmi les cinq', () => {
  const readSource = (day: string, source: RuleSource): RuleLines => {
    const found = readDayRules(parseCivilDate(day), FIDELITY).find((read) => read.source === source);
    if (found === undefined || found.rule === null) throw new Error(`${day} : pas de règle « ${source} »`);
    return found.rule;
  };

  test('2 octobre : dimanche à Laudes et à Vêpres, férie aux petites heures ; son commun dit dimanche partout', () => {
    const rules = readHourRules({
      office: readSource('2026-10-02', 'office'),
      commune: readSource('2026-10-02', 'commune'),
      // « vide C4 » : pas de `$communerule`.
      exCommune: null,
      commemoration: null,
      scripture: readSource('2026-10-02', 'temporal'),
    });
    expect([rules.office.majorHourPsalms, rules.office.minorHourPsalms]).toEqual(['sunday', 'feria']);
    expect(rules.office.fifthVespersPsalm).toEqual({
      psalm: 116,
      secondVespersPsalm: 137,
      isIgnored: false,
    });
    expect(rules.commune?.minorHourPsalms).toBe('sunday');
    expect(rules.commune?.fifthVespersPsalm.secondVespersPsalm).toBe(131);
  });

  test('16 août 2027, S. Joachim : le psaume 116 et les psaumes du dimanche ne sont que dans la règle du commun', () => {
    const commune = readSource('2027-08-16', 'commune');
    const rules = readHourRules({
      office: readSource('2027-08-16', 'office'),
      commune,
      exCommune: commune,
      commemoration: null,
      scripture: null,
    });
    expect(rules.office.majorHourPsalms).toBe('season');
    expect(rules.office.minorHourPsalms).toBe('season');
    expect(rules.office.fifthVespersPsalm).toEqual({
      psalm: null,
      secondVespersPsalm: null,
      isIgnored: false,
    });
    expect(rules.commune?.majorHourPsalms).toBe('sunday');
    expect(rules.commune?.fifthVespersPsalm.psalm).toBe(116);
    expect(rules.exCommune?.minorHourPsalms).toBe('sunday');
    expect(rules.exCommune?.minorHourAntiphons).toBe('lauds');
  });
});
