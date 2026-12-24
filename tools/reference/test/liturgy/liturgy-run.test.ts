// Comparaison liturgique de bout en bout sur un oracle factice (une année de trois jours) : modes,
// nombres attendus, classements, garde R1, passe des réglages, impact, jours dépendant de la plateforme.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { DecisionRegisterView } from '../../src/liturgy/decision-register-view.ts';
import {
  LITURGY_EXIT_CODES,
  chooseLiturgyExitCode,
  type LiturgyCommandMode,
} from '../../src/liturgy/liturgy-command.ts';
import type { LiturgyExpectedCounts } from '../../src/liturgy/liturgy-expected-counts.ts';
import { runLiturgyCommand } from '../../src/liturgy/liturgy-run.ts';
import {
  createBootstrapVigiliaSide,
  type AppliedDecisionTrace,
  type RubricPolicyId,
  type VigiliaSettings,
  type VigiliaSide,
} from '../../src/liturgy/vigilia-side.ts';
import {
  FIXTURE_PLATFORM,
  createFixtureExpectedCounts,
  createFixturePaths,
  removeFixturePaths,
  readJson,
  writeFixtureDatabase,
  writeFixtureOracle,
  writeJson,
  type FixturePaths,
  type FixtureYear,
} from './liturgy-fixtures.ts';
import {
  createMassLine,
  createOfficeLine,
  createOrdinaryLines,
  createProperLine,
} from './oracle-fixtures.ts';
import {
  CERTA_DECISIO,
  CONFIRMATIO,
  createFixtureDecisions,
  createTrace,
  FICTA_DECISIO,
  TRES_DECISIO,
} from './decision-fixtures.ts';

afterEach(removeFixturePaths);

/** Trois jours : le 2 cite la cible d'un remplacement ; le 3 a deux messes et des commémoraisons qui diffèrent. */
function createFixtureYear(): FixtureYear {
  const office = (date: string, winner: string, sources: string[]) =>
    createOfficeLine(date, {
      winner,
      color: 'black',
      commemorations: sources.map((source) => ({ key: '1', source })),
    });
  const mass = (date: string, winner: string, massNumber: number, sources: string[]) =>
    createMassLine(date, {
      winner,
      color: 'black',
      massNumber,
      commemorations: sources.map((source) => ({ key: '1', source, code: 2 })),
    });
  return {
    year: 2030,
    office: [
      office('2030-01-01', 'Sancti/01-01.txt', []),
      office('2030-01-02', 'Tempora/Fict1-0r.txt', ['getcommemoratio:Sancti/01-02.txt']),
      office('2030-01-03', 'Sancti/01-03.txt', []),
    ],
    masses: [
      mass('2030-01-01', 'Sancti/01-01.txt', 1, []),
      mass('2030-01-02', 'Tempora/Fict1-0r.txt', 1, ['Sancti/01-02.txt']),
      mass('2030-01-03', 'Sancti/01-03.txt', 1, ['embedded:Sancti/04-25.txt']),
      mass('2030-01-03', 'Sancti/01-03.txt', 2, []),
    ],
    propers: [
      // Forme de l'oracle réel (invitation développée, lignes vides), texte de remplissage.
      createProperLine('2030-01-01', {
        winner: 'Sancti/01-01.txt',
        section: 'Oratio',
        text: 'v. Orémus.\n\n\nTextus.\n$Qui tecum\n\n\n',
      }),
      createProperLine('2030-01-01', { winner: 'Sancti/01-01.txt', section: 'Communicantes', text: null }),
    ],
  };
}

const DO_WINNERS: Record<string, string> = {
  '2030-01-01': 'Sancti/01-01',
  '2030-01-02': 'Tempora/Fict1-0r',
  '2030-01-03': 'Sancti/01-03',
};

/**
 * Côté Vigilia factice : gagnants par date, autres gagnants sous `current`, traces sous `current`.
 * `fidelityTraces` : traces sous `divinum-officium` (le moteur réel y note aussi ses décisions, option
 * `do`) ; c'est sur elles que se contrôlent les jours de désaccord.
 */
function createFakeSide(
  winners: Record<string, string>,
  current: {
    winners?: Record<string, string>;
    traces?: Record<string, AppliedDecisionTrace[]>;
    fidelityTraces?: Record<string, AppliedDecisionTrace[]>;
  } = {},
): VigiliaSide {
  // Une option imposée (--decision) ramène ce côté factice aux gagnants de base.
  const hasPolicyOnly = (settings: VigiliaSettings, policy: RubricPolicyId) =>
    settings.policy === policy && Object.keys(settings.overrides).length === 0;
  const isCurrent = (settings: VigiliaSettings) => hasPolicyOnly(settings, 'current');
  const listTraces = (date: string, settings: VigiliaSettings) =>
    (isCurrent(settings)
      ? current.traces?.[date]
      : hasPolicyOnly(settings, 'divinum-officium')
        ? current.fidelityTraces?.[date]
        : undefined) ?? [];
  return {
    description: 'factice',
    computeDay: (date, settings) => ({
      keys: { winner: (isCurrent(settings) ? current.winners?.[date] : undefined) ?? winners[date] ?? null },
      appliedDecisions: listTraces(date, settings),
    }),
    planMass: (date) =>
      (date === '2030-01-03' ? [1, 2] : [1]).map((massNumber) => ({
        massNumber,
        keys: {},
        appliedDecisions: [],
      })),
    composeMass: (date, massNumber) => ({
      texts: { Oratio: date === '2030-01-01' && massNumber === 1 ? '$Oremus\nTextus.\n$Qui tecum' : null },
      appliedDecisions: [],
    }),
    composeOrdinary: () => ({
      texts: { script: 'Textus.\n&introitus', calls: new Map(), text: 'Textus.' },
      appliedDecisions: [],
    }),
  };
}

type Setup = { paths: FixturePaths; side: VigiliaSide; decisions: DecisionRegisterView };

function setUp(options: { comparedKeys?: string[]; version?: 1 | 2; side?: VigiliaSide } = {}): Setup {
  const paths = createFixturePaths();
  writeFixtureOracle(paths.oracle, [createFixtureYear()]);
  writeFixtureDatabase(paths.base, options.version ?? 2);
  writeJson(paths.classifications, {});
  const expected = createFixtureExpectedCounts(2030);
  expected.comparedKeys = Object.fromEntries(
    (options.comparedKeys ?? []).map((key) => [key, 'active' as const]),
  );
  writeJson(paths.expectedCounts, expected);
  return { paths, side: options.side ?? createBootstrapVigiliaSide(), decisions: createFixtureDecisions() };
}

function run(
  setup: Setup,
  mode: LiturgyCommandMode,
  extra: Partial<{ policy: RubricPolicyId; decision: { decisionId: string; option: string } }> = {},
) {
  return runLiturgyCommand(
    {
      mode,
      base: setup.paths.base,
      oracle: setup.paths.oracle,
      output: setup.paths.output,
      policy: extra.policy ?? null,
      decision: extra.decision ?? null,
    },
    {
      pinnedCommit: 'a'.repeat(40),
      classificationsPath: setup.paths.classifications,
      expectedCountsPath: setup.paths.expectedCounts,
      side: setup.side,
      decisions: setup.decisions,
    },
  );
}

/** Met les nombres attendus à jour, puis rend le résultat de `--check`. */
function updateThenCheck(setup: Setup) {
  run(setup, 'update-expected-counts');
  return run(setup, 'check');
}

describe('sans clé active (livrable du lot P02)', () => {
  it('compte les jours, les messes, les sections, Laudes = messe 1, et passe --check après la mise à jour', () => {
    const setup = setUp();
    const update = run(setup, 'update-expected-counts');
    expect(update.hasWrittenExpectedCounts).toBe(true);
    const written = readJson(setup.paths.expectedCounts) as LiturgyExpectedCounts;
    expect(written.range).toMatchObject({ days: 3, masses: 4, properSections: 2 });
    expect(written.oracleConsistency.laudesEqualsMass).toBe(2);
    expect(written.oracleFingerprints.platform).toBe(FIXTURE_PLATFORM);
    expect(Object.keys(written.oracleFingerprints.outputs)).toEqual([
      'horas-2030.jsonl',
      'missa-2030.jsonl',
      'propers-2030.jsonl',
    ]);
    const check = run(setup, 'check');
    expect(check.verdict?.problems).toEqual([]);
    expect(chooseLiturgyExitCode('check', check.verdict?.problems.length ?? 0)).toBe(
      LITURGY_EXIT_CODES.success,
    );
    expect(
      ['summary.json', 'differences.json', 'report.md'].every((name) =>
        existsSync(join(setup.paths.output, name)),
      ),
    ).toBe(true);
    // Nombres mesurés au format du fichier versionné : ceux que la CI montre (ADR 0008, section 8.9).
    expect(readFileSync(join(setup.paths.output, 'liturgy-expected-counts.measured.json'), 'utf8')).toBe(
      readFileSync(setup.paths.expectedCounts, 'utf8'),
    );
    const report = readFileSync(join(setup.paths.output, 'report.md'), 'utf8');
    expect(report).toContain('Aucun écart.');
    expect(report).toContain('- Aucune.');
    expect(readJson(join(setup.paths.output, 'summary.json'))).toMatchObject({
      mode: 'check',
      laudesEqualsMass: 2,
      notCompared: { 'horas.winner': 3, 'missa.winner': 4 },
    });
  });

  it('écrit un texte des propres en écart par son empreinte dans le rapport', () => {
    const side = createFakeSide(DO_WINNERS);
    side.composeMass = (date, massNumber) => ({
      texts: { Oratio: date === '2030-01-01' && massNumber === 1 ? 'Alter.' : null },
      appliedDecisions: [],
    });
    const setup = setUp({ comparedKeys: ['missa.propers.Oratio'], side });
    const check = updateThenCheck(setup);
    expect(check.verdict?.problems).toEqual([
      'écart non classé (passe de fidélité) : 2030-01-01|missa:1|propers.Oratio',
    ]);
    const report = readFileSync(join(setup.paths.output, 'report.md'), 'utf8');
    expect(report).toMatch(
      /`2030-01-01\|missa:1\|propers\.Oratio` \(fidélité, unclassified\) : DO sha256:[0-9a-f]{64}/u,
    );
    expect(readFileSync(join(setup.paths.output, 'summary.json'), 'utf8')).not.toContain('Alter.');
  });

  it('ordinaire : exigé et comparé si une de ses clés est active ; écart par empreinte et extrait', () => {
    const comparedKeys = ['missa.ordinary.script', 'missa.ordinary.text'];
    const setup = setUp({ comparedKeys, side: createFakeSide(DO_WINNERS) });
    expect(() => run(setup, 'check')).toThrow(/ordinary-2030\.jsonl : absente/u);
    // Le côté factice rend « Textus. » puis « &introitus », dont la valeur est « Textus. » d'un seul côté.
    const massUnits: ReadonlyArray<readonly [string, number]> = [
      ['2030-01-01', 1],
      ['2030-01-02', 1],
      ['2030-01-03', 1],
      ['2030-01-03', 2],
    ];
    const year = createFixtureYear();
    year.propers = massUnits.map(([date, massNumber]) =>
      createProperLine(date, { massNumber, text: massNumber === 2 ? 'Additum.' : null }),
    );
    year.ordinary = createOrdinaryLines(
      {},
      massUnits.map(([date, massNumber]) => ({
        date,
        massNumber,
        script: 'Textus.\n\n&introitus',
        calls: {},
      })),
    );
    writeFixtureOracle(setup.paths.oracle, [year]);
    const check = updateThenCheck(setup);
    expect(check.verdict?.problems).toEqual([
      'écart non classé (passe de fidélité) : 2030-01-03|missa:2|ordinary.text',
    ]);
    const written = readJson(setup.paths.expectedCounts) as LiturgyExpectedCounts;
    expect(written.keys['missa.ordinary.script']).toMatchObject({ identical: 4, different: 0 });
    expect(written.keys['missa.ordinary.text']).toMatchObject({ identical: 3, different: 1 });
    expect(Object.keys(written.oracleFingerprints.outputs)).toContain('ordinary-2030.jsonl');
    expect(readFileSync(join(setup.paths.output, 'report.md'), 'utf8')).toMatch(
      /DO : « [0-9a-f]{16} …Textus\. Additum\.… »/u,
    );
    expect(readFileSync(join(setup.paths.output, 'summary.json'), 'utf8')).not.toContain('Additum');
  });

  it('un nombre attendu modifié à la main fait échouer --check (code 1)', () => {
    const setup = setUp();
    run(setup, 'update-expected-counts');
    const expected = readJson(setup.paths.expectedCounts) as LiturgyExpectedCounts;
    expected.oracleConsistency.laudesEqualsMass = 3;
    writeJson(setup.paths.expectedCounts, expected);
    const check = run(setup, 'check');
    expect(check.verdict?.problems[0]).toBe(
      'nombre attendu différent : oracleConsistency.laudesEqualsMass : attendu 3, mesuré 2',
    );
    expect(chooseLiturgyExitCode('check', check.verdict?.problems.length ?? 0)).toBe(
      LITURGY_EXIT_CODES.checkFailed,
    );
    expect(chooseLiturgyExitCode('report', check.verdict?.problems.length ?? 0)).toBe(
      LITURGY_EXIT_CODES.success,
    );
  });

  it('n’appelle pas le côté Vigilia', () => {
    const side = createBootstrapVigiliaSide();
    side.computeDay = () => {
      throw new Error('appel inattendu');
    };
    expect(updateThenCheck(setUp({ side })).verdict?.problems).toEqual([]);
  });
});

describe('oracle et base contrôlés avant de comparer', () => {
  it('refuse une sortie modifiée depuis le manifeste', () => {
    const setup = setUp();
    writeFileSync(join(setup.paths.oracle, 'horas-2030.jsonl'), '');
    expect(() => run(setup, 'check')).toThrow(/fichier modifié depuis le manifeste/u);
  });

  it('refuse une base construite depuis un autre commit', () => {
    const setup = setUp();
    writeFixtureDatabase(join(setup.paths.root, 'other.sqlite'), 2, 'b'.repeat(40));
    setup.paths.base = join(setup.paths.root, 'other.sqlite');
    expect(() => run(setup, 'check')).toThrow(/construite depuis le commit b{40}/u);
  });

  it('remplacements du temporal de la base différents de ceux de l’oracle : --check échoue', () => {
    const setup = setUp();
    run(setup, 'update-expected-counts');
    writeFixtureDatabase(join(setup.paths.root, 'autre-table.sqlite'), 2, undefined, [
      { from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0s' },
    ]);
    setup.paths.base = join(setup.paths.root, 'autre-table.sqlite');
    const check = run(setup, 'check');
    expect(check.verdict?.temporalSubstitutions).toMatchObject({ table: 1, oracle: 1, identical: 0 });
    expect(check.verdict?.problems).toEqual([
      'remplacement du temporal différent de Generale.txt (ADR 0008, section 8.8) : Tempora/Fict1-0, ' +
        'base Tempora/Fict1-0=Tempora/Fict1-0s, oracle Tempora/Fict1-0=Tempora/Fict1-0r',
    ]);
  });

  it('refuse une clé active que le côté Vigilia ne calcule pas', () => {
    const setup = setUp({ comparedKeys: ['horas.winner'] });
    expect(() => run(setup, 'check')).toThrow(/clé active non calculée \(2030-01-01\|horas\|winner\)/u);
  });
});

describe('passe de fidélité', () => {
  it('un écart non classé fait échouer ; classé, il passe ; périmé, il échoue', () => {
    const setup = setUp({
      comparedKeys: ['horas.winner'],
      side: createFakeSide({ ...DO_WINNERS, '2030-01-03': 'Sancti/01-04' }),
    });
    expect(updateThenCheck(setup).verdict?.problems).toEqual([
      'écart non classé (passe de fidélité) : 2030-01-03|horas|winner',
    ]);
    const classification = {
      category: 'vigilia-bug',
      reason: 'raison factice',
      evidence: ['Fichier factice, l. 1'],
      vigiliaValue: 'Sancti/01-04',
      referenceValue: 'Sancti/01-03',
    };
    writeJson(setup.paths.classifications, { '2030-01-03|horas|winner': classification });
    expect(updateThenCheck(setup).verdict?.problems).toEqual([]);
    writeJson(setup.paths.classifications, {
      '2030-01-03|horas|winner': { ...classification, vigiliaValue: 'Sancti/01-05' },
    });
    expect(updateThenCheck(setup).verdict?.problems).toContain(
      'classement périmé (values-changed) : 2030-01-03|horas|winner',
    );
  });

  it('rang et titre : bloquants comme les autres clés, dans les deux passes', () => {
    const plain = createFakeSide(DO_WINNERS);
    // Rang et titre faux : le 1er janvier sous la politique de fidélité, le 2 sous les réglages.
    const wrongDays = new Map([
      ['2030-01-01', 'divinum-officium'],
      ['2030-01-02', 'current'],
    ]);
    const headlines = new Map(
      createFixtureYear().office.map((line) => [line.date, { rank: line.rank, title: line.title }] as const),
    );
    const readHeadline = (date: string, settings: VigiliaSettings) =>
      wrongDays.get(date) === settings.policy ? { rank: '1', title: 'Alius' } : { ...headlines.get(date) };
    const setup = setUp({
      comparedKeys: ['horas.rank', 'horas.title', 'missa.rank', 'missa.title'],
      side: {
        ...plain,
        computeDay: (date, settings) => ({ keys: readHeadline(date, settings), appliedDecisions: [] }),
        planMass: (date, settings) =>
          plain
            .planMass(date, settings)
            .map((mass) => ({ ...mass, keys: { ...mass.keys, ...readHeadline(date, settings) } })),
      },
    });
    const problems = updateThenCheck(setup).verdict?.problems ?? [];
    expect([...problems].sort()).toEqual([
      'écart des réglages sans décision (passe current) : 2030-01-02|horas|rank',
      'écart des réglages sans décision (passe current) : 2030-01-02|horas|title',
      'écart des réglages sans décision (passe current) : 2030-01-02|missa:1|rank',
      'écart des réglages sans décision (passe current) : 2030-01-02|missa:1|title',
      'écart non classé (passe de fidélité) : 2030-01-01|horas|rank',
      'écart non classé (passe de fidélité) : 2030-01-01|horas|title',
      'écart non classé (passe de fidélité) : 2030-01-01|missa:1|rank',
      'écart non classé (passe de fidélité) : 2030-01-01|missa:1|title',
    ]);
  });

  it('compte les textes identiques aux lignes vides près (« v. Orémus. » de DO face au jeton)', () => {
    const setup = setUp({ comparedKeys: ['missa.propers.Oratio'], side: createFakeSide(DO_WINNERS) });
    const check = updateThenCheck(setup);
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.measured.keys['missa.propers.Oratio']).toEqual({
      identical: 3,
      identicalModuloBlankLines: 1,
      different: 0,
      classified: 0,
    });
  });
});

describe('garde R1', () => {
  const side = () =>
    createFakeSide({ ...DO_WINNERS, '2030-01-02': 'Tempora/Fict1-0', '2030-01-03': 'Sancti/01-04' });

  it('base au schéma 1 : classe seulement l’écart dont la ligne cite une cible', () => {
    const setup = setUp({ comparedKeys: ['horas.winner'], version: 1, side: side() });
    const check = updateThenCheck(setup);
    expect(check.verdict?.pendingR1).toBe(1);
    expect(check.verdict?.problems).toEqual([
      'écart non classé (passe de fidélité) : 2030-01-03|horas|winner',
    ]);
    const automatic = check.verdict?.fidelity.differences.find((item) => item.isAutomatic);
    expect(automatic?.outcome.unit).toBe('2030-01-02|horas|winner');
    expect(automatic?.classification?.evidence).toEqual([
      'web/www/Tabulae/Tempora/Generale.txt l. 7 : Tempora/Fict1-0=Tempora/Fict1-0r',
    ]);
  });

  it('base au schéma 2 : la garde ne joue plus, l’écart n’est pas classé', () => {
    const setup = setUp({ comparedKeys: ['horas.winner'], version: 2, side: side() });
    const check = updateThenCheck(setup);
    expect(check.verdict?.pendingR1).toBe(0);
    expect(check.verdict?.problems).toContain(
      'écart non classé (passe de fidélité) : 2030-01-02|horas|winner',
    );
  });

  it('pendingR1 non nul attendu avec une base au schéma 2 : --check échoue', () => {
    const setup = setUp({
      comparedKeys: ['horas.winner'],
      version: 1,
      side: createFakeSide({ ...DO_WINNERS, '2030-01-02': 'X/Y' }),
    });
    run(setup, 'update-expected-counts');
    writeFixtureDatabase(join(setup.paths.root, 'two.sqlite'), 2);
    setup.paths.base = join(setup.paths.root, 'two.sqlite');
    expect(run(setup, 'check').verdict?.problems).toContain(
      'nombre attendu différent : pendingR1 : attendu 1, mesuré 0',
    );
  });
});

describe('passe des réglages', () => {
  it('un écart propre à current sans décision échoue ; avec une décision, il est attribué et compté', () => {
    const changed = { winners: { '2030-01-01': 'Sancti/01-09' } };
    const setup = setUp({ comparedKeys: ['horas.winner'], side: createFakeSide(DO_WINNERS, changed) });
    expect(updateThenCheck(setup).verdict?.problems).toEqual([
      'écart des réglages sans décision (passe current) : 2030-01-01|horas|winner',
    ]);
    const trace = createTrace('fictaDecisio');
    const fidelityTraces = { '2030-01-01': [{ ...trace, option: 'do' }] };
    setup.side = createFakeSide(DO_WINNERS, {
      ...changed,
      traces: { '2030-01-01': [trace] },
      fidelityTraces,
    });
    const check = updateThenCheck(setup);
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.measured.decisionDisagreements).toEqual({
      fictaDecisio: { optionsDisagreeDays: 1, attributedDifferences: 1 },
    });
  });
});

/** Traces de la passe de fidélité : les mêmes décisions, option `do`. */
function withDoOption(
  traces: Record<string, AppliedDecisionTrace[]>,
): Record<string, AppliedDecisionTrace[]> {
  return Object.fromEntries(
    Object.entries(traces).map(([date, list]) => [date, list.map((trace) => ({ ...trace, option: 'do' }))]),
  );
}

describe('registre des décisions (lot P08)', () => {
  const CHANGED = { '2030-01-01': 'Sancti/01-09' };

  /** Les mêmes traces dans les deux passes, avec l'option `do` dans la passe de fidélité (moteur réel). */
  function setUpWithTraces(
    traces: Record<string, AppliedDecisionTrace[]>,
    decisions = createFixtureDecisions(),
    fidelityTraces = withDoOption(traces),
  ) {
    const side = createFakeSide(DO_WINNERS, { winners: CHANGED, traces, fidelityTraces });
    const setup = setUp({ comparedKeys: ['horas.winner'], side });
    setup.decisions = decisions;
    return setup;
  }

  it('écart attribué à une décision provisoire : owner-decision ; décision sans point : non mesurée', () => {
    const trace = createTrace('fictaDecisio');
    const setup = setUpWithTraces({ '2030-01-01': [trace] });
    const check = updateThenCheck(setup);
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.attributed.map((item) => item.category)).toEqual(['owner-decision']);
    expect(check.verdict?.unmeasuredDecisions).toEqual(['expectansDecisio']);
    expect(Object.keys(check.verdict?.measured.decisionDisagreements ?? {})).toEqual(['fictaDecisio']);
    expect(readJson(join(setup.paths.output, 'summary.json'))).toMatchObject({
      unmeasuredDecisions: ['expectansDecisio'],
      attributedSettingsDifferences: { 'owner-decision': 1, 'documented-choice': 0 },
    });
    const differences = readJson(join(setup.paths.output, 'differences.json')) as {
      settings: { category: string }[];
    };
    expect(differences.settings.map((item) => item.category)).toEqual(['owner-decision']);
    const report = readFileSync(join(setup.paths.output, 'report.md'), 'utf8');
    expect(report).toContain('(réglages, owner-decision : fictaDecisio)');
    expect(report).toContain('Décisions non mesurées (point de décision pas encore écrit) : 1.');
  });

  it('décision prise : documented-choice ; jours de disagreesOn contrôlés dans l’intervalle comparé', () => {
    const trace = createTrace('certaDecisio');
    const decisions = createFixtureDecisions([CERTA_DECISIO, CONFIRMATIO]);
    const check = updateThenCheck(setUpWithTraces({ '2030-01-01': [trace] }, decisions));
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.attributed.map((item) => item.category)).toEqual(['documented-choice']);
    const moved = setUpWithTraces({ '2030-01-02': [trace] }, decisions);
    expect(updateThenCheck(moved).verdict?.problems).toEqual([
      'écart des réglages sans décision (passe current) : 2030-01-01|horas|winner',
      'jour de disagreesOn où les options de certaDecisio ne divergent pas : 2030-01-01',
      'jour où les options de certaDecisio divergent, absent de disagreesOn : 2030-01-02',
    ]);
  });

  it('jours de désaccord contrôlés sur la passe de fidélité ; un jour propre à current : avertissement', () => {
    const trace = createTrace('certaDecisio');
    const decisions = createFixtureDecisions([CERTA_DECISIO, CONFIRMATIO]);
    const settingsTraces = { '2030-01-01': [trace], '2030-01-03': [trace] };
    const fidelityTraces = withDoOption({ '2030-01-01': [trace] });
    const check = updateThenCheck(setUpWithTraces(settingsTraces, decisions, fidelityTraces));
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.warnings).toContain(
      "certaDecisio : jours de désaccord différents sous current (d'autres réglages changent le chemin) : current seulement 1 jour(s), premier 2030-01-03 ; divinum-officium seulement aucun",
    );
    expect(check.verdict?.measured.decisionDisagreements).toEqual({
      certaDecisio: { optionsDisagreeDays: 1, attributedDifferences: 1 },
    });
  });

  it('décision à trois options : l’option prise rend l’issue de do, l’écart reste sans décision', () => {
    const outcomes = { do: 'nulla', alia: 'Oratio', configurata: 'nulla' };
    const trace = { decisionId: 'tresDecisio', option: 'configurata', outcomes, optionsDisagree: true };
    const decisions = createFixtureDecisions([TRES_DECISIO]);
    const check = updateThenCheck(setUpWithTraces({ '2030-01-01': [trace] }, decisions));
    expect(check.verdict?.problems).toEqual([
      'écart des réglages sans décision (passe current) : 2030-01-01|horas|winner',
    ]);
    expect(check.verdict?.measured.decisionDisagreements).toEqual({
      tresDecisio: { optionsDisagreeDays: 1, attributedDifferences: 0 },
    });
  });

  it('traces : décision inconnue, sans point de décision, option inattendue, confirmation divergente', () => {
    // Traces sous current seulement : une confirmation ne diverge dans aucune passe.
    const setup = setUpWithTraces(
      {
        '2030-01-01': [
          createTrace('ignotaDecisio', 'do', false),
          createTrace('expectansDecisio', 'do'),
          createTrace('fictaDecisio', 'do'),
          // Confirmation : une seule issue, mais optionsDisagree vrai (trace incohérente).
          {
            decisionId: 'confirmatio',
            option: 'do',
            outcomes: { do: 'Textus primus' },
            optionsDisagree: true,
          },
        ],
      },
      undefined,
      {},
    );
    expect(updateThenCheck(setup).verdict?.problems).toEqual([
      'écart des réglages sans décision (passe current) : 2030-01-01|horas|winner',
      'décision inconnue dans les traces (passe des réglages) : ignotaDecisio (1 jour(s), premier 2030-01-01)',
      'décision consultée sans point de décision écrit (DECISION_POINTS_PENDING, ou hors de la phase 2) : expectansDecisio (1 jour(s), premier 2030-01-01)',
      'option do prise par fictaDecisio (passe des réglages, attendu rubricae) (1 jour(s), premier 2030-01-01)',
      'optionsDisagree ne suit pas les issues de la trace (passe des réglages) : confirmatio (1 jour(s), premier 2030-01-01)',
      'options de confirmatio divergentes alors que disagreesOn est null : 1 jour(s), premier 2030-01-01',
    ]);
  });

  it('classements : decisionId inconnu, owner-decision sur une décision prise', () => {
    const decisions = createFixtureDecisions([FICTA_DECISIO, CERTA_DECISIO]);
    const setup = setUpWithTraces({}, decisions);
    setup.side = createFakeSide({ ...DO_WINNERS, '2030-01-03': 'Sancti/01-04' });
    const classification = {
      category: 'owner-decision',
      reason: 'raison factice',
      evidence: ['Fichier factice, l. 1'],
      vigiliaValue: 'Sancti/01-04',
      referenceValue: 'Sancti/01-03',
    };
    writeJson(setup.paths.classifications, {
      '2030-01-03|horas|winner': { ...classification, decisionId: 'certaDecisio' },
      '2030-01-02|horas|winner': { ...classification, decisionId: 'ignotaDecisio' },
    });
    const problems = updateThenCheck(setup).verdict?.problems ?? [];
    expect(problems).toContain(
      'owner-decision sur une décision déjà prise : certaDecisio (2030-01-03|horas|winner)',
    );
    expect(problems).toContain(
      'décision inconnue dans liturgy-classifications.json : ignotaDecisio (2030-01-02|horas|winner)',
    );
  });

  it('--decision refuse une décision inconnue, une option inconnue, une décision sans point de décision', () => {
    const setup = setUp({ comparedKeys: ['horas.winner'], side: createFakeSide(DO_WINNERS) });
    const decide = (decisionId: string, option: string) => () =>
      run(setup, 'decision', { decision: { decisionId, option } });
    expect(decide('ignotaDecisio', 'do')).toThrow(/décision inconnue : « ignotaDecisio »/u);
    expect(decide('fictaDecisio', 'alia')).toThrow(
      /option inconnue pour fictaDecisio : « alia » \(options : do, rubricae\)/u,
    );
    expect(decide('expectansDecisio', 'rubricae')).toThrow(
      /expectansDecisio n'a pas encore de point de décision/u,
    );
  });
});

describe('variantes', () => {
  it('--decision écrit un rapport d’impact face à current, sans jugement', () => {
    const setup = setUp({
      comparedKeys: ['horas.winner'],
      side: createFakeSide(DO_WINNERS, { winners: { '2030-01-01': 'Sancti/01-09' } }),
    });
    run(setup, 'report');
    expect(existsSync(join(setup.paths.output, 'liturgy-expected-counts.measured.json'))).toBe(true);
    const outcome = run(setup, 'decision', { decision: { decisionId: 'fictaDecisio', option: 'do' } });
    expect(outcome.verdict).toBeNull();
    expect(existsSync(join(setup.paths.output, 'liturgy-expected-counts.measured.json'))).toBe(false);
    expect(outcome.impactPath).toBe(join(setup.paths.output, 'impact', 'impact-fictaDecisio-do.json'));
    expect(readJson(outcome.impactPath!)).toMatchObject({
      dayCount: 1,
      dates: ['2030-01-01'],
      unitCountsByFamily: { 'horas.winner': 1 },
    });
  });

  it('--policy écrit impact-policy-<politique>.json', () => {
    const setup = setUp({ comparedKeys: ['horas.winner'], side: createFakeSide(DO_WINNERS) });
    const outcome = run(setup, 'policy', { policy: 'written-rubrics' });
    expect(outcome.impactPath).toBe(join(setup.paths.output, 'impact', 'impact-policy-written-rubrics.json'));
    expect(readJson(outcome.impactPath!)).toMatchObject({ dayCount: 0, dates: [], units: [] });
  });
});

describe('jours dépendant de la plateforme', () => {
  /** Le 2030-01-03 dépend de la plateforme ; Vigilia y diffère de DO (gagnant), écart classé. */
  const EXCLUDED_UNIT = '2030-01-03|horas|winner';
  const EXCLUDED_CLASSIFICATION = {
    category: 'vigilia-bug',
    reason: 'raison factice',
    evidence: ['Fichier factice, l. 1'],
    vigiliaValue: 'Sancti/01-04',
    referenceValue: 'Sancti/01-03',
  };

  function setUpPlatformDependentDay(): Setup {
    const setup = setUp({
      comparedKeys: ['horas.winner'],
      side: createFakeSide({ ...DO_WINNERS, '2030-01-03': 'Sancti/01-04' }),
    });
    writeJson(setup.paths.classifications, { [EXCLUDED_UNIT]: EXCLUDED_CLASSIFICATION });
    run(setup, 'update-expected-counts');
    const expected = readJson(setup.paths.expectedCounts) as LiturgyExpectedCounts;
    expected.platformDependentDays = { '2030-01-03': 'explication factice' };
    writeJson(setup.paths.expectedCounts, expected);
    run(setup, 'update-expected-counts');
    return setup;
  }

  /** Nombres attendus vus d'une autre plateforme : la référence devient « other-x64 ». */
  function moveReference(setup: Setup, change: (expected: LiturgyExpectedCounts) => void = () => {}): void {
    const expected = readJson(setup.paths.expectedCounts) as LiturgyExpectedCounts;
    expected.oracleFingerprints.platform = 'other-x64';
    change(expected);
    writeJson(setup.paths.expectedCounts, expected);
  }

  it('sur la référence, le jour est comparé, son classement contrôlé ; son empreinte est ôtée', () => {
    const setup = setUpPlatformDependentDay();
    const check = run(setup, 'check');
    expect(check.context.excludedDates).toEqual([]);
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.warnings).toEqual([]);
    expect(check.comparison.range.days).toBe(3);
    setup.side = createFakeSide(DO_WINNERS);
    expect(run(setup, 'check').verdict?.problems).toContain(
      `classement périmé (no-longer-different) : ${EXCLUDED_UNIT}`,
    );
  });

  it('ailleurs, le jour est ôté ; nombres et classement du jour passent en avertissements', () => {
    const setup = setUpPlatformDependentDay();
    moveReference(setup);
    const check = run(setup, 'check');
    expect(check.context.excludedDates).toEqual(['2030-01-03']);
    expect(check.verdict?.problems).toEqual([]);
    expect(check.verdict?.warnings[0]).toMatch(
      /jours dépendant de la plateforme ôtés sous test-x64 \(référence other-x64\)/u,
    );
    expect(check.verdict?.warnings).toContain(`classement non contrôlé : ${EXCLUDED_UNIT}`);
    expect(check.verdict?.fidelity.stale).toEqual([]);
    expect(() => run(setup, 'update-expected-counts')).toThrow(/plateforme de référence \(other-x64\)/u);
  });

  it('ailleurs, une empreinte de l’oracle qui diffère reste un problème', () => {
    const setup = setUpPlatformDependentDay();
    moveReference(setup, (expected) => {
      expected.oracleFingerprints.outputs['horas-2030.jsonl'] = `sha256:${'0'.repeat(64)}`;
    });
    const problems = run(setup, 'check').verdict?.problems ?? [];
    expect(problems[0]).toMatch(
      /^nombre attendu différent : oracleFingerprints\.outputs\.horas-2030\.jsonl : /u,
    );
    expect(problems[1]).toMatch(/mesurées sous test-x64, référence other-x64 : suivre la procédure/u);
  });

  it('ailleurs, un nombre de tables de transfert qui diffère reste un problème', () => {
    const setup = setUpPlatformDependentDay();
    moveReference(setup, (expected) => {
      expected.transferTables.tables = 70;
    });
    expect(run(setup, 'check').verdict?.problems[0]).toBe(
      'nombre attendu différent : transferTables.tables : attendu 70, mesuré 0',
    );
  });

  it('ailleurs, un classement d’un autre jour reste contrôlé', () => {
    const setup = setUpPlatformDependentDay();
    moveReference(setup);
    writeJson(setup.paths.classifications, {
      [EXCLUDED_UNIT]: EXCLUDED_CLASSIFICATION,
      '2030-01-02|horas|winner': { ...EXCLUDED_CLASSIFICATION, vigiliaValue: 'X/Y', referenceValue: 'X/Z' },
    });
    expect(run(setup, 'check').verdict?.problems).toEqual([
      'classement périmé (no-longer-different) : 2030-01-02|horas|winner',
    ]);
  });
});
