// Lecture de la sortie de perl/dump-sections.pl, sans Perl. Phrases factices.
import { describe, expect, test } from 'vitest';
import {
  EXPECTED_PERL_PROBLEM_COUNTS,
  UNIT_SEPARATOR,
  describeSectionKey,
  listFolderArguments,
  listReferenceDumpProblems,
  parsePerlDiagnostics,
  parseReferenceDump,
  parseReferenceLine,
  readDumpSectionsRun,
} from '../src/reference-dump.ts';

describe('parseReferenceLine', () => {
  test('coupe aux trois premières tabulations : le texte garde les siennes', () => {
    const line = ['horas', 'Sancti/10-07', 'Oratio', `alpha\tbeta${UNIT_SEPARATOR}gamma`].join('\t');
    expect(parseReferenceLine(line)).toEqual({
      domain: 'horas',
      file: 'Sancti/10-07',
      section: 'Oratio',
      text: 'alpha\tbeta\ngamma',
    });
  });

  test('ligne mal formée, domaine inconnu, fichier vide : erreur', () => {
    expect(() => parseReferenceLine('horas\tSancti/10-07\tOratio')).toThrow(/moins de trois tabulations/);
    expect(() => parseReferenceLine('liber\tSancti/10-07\tOratio\talpha')).toThrow(/domaine inconnu/);
    expect(() => parseReferenceLine('horas\t\tOratio\talpha')).toThrow(/sans fichier/);
  });
});

describe('parseReferenceDump', () => {
  test('lit chaque ligne, ignore le dernier saut de ligne et les « \\r »', () => {
    const output =
      'missa\tSancti/10-07\tIntroitus\talpha\r\nhoras\tPsalterium/Psalmi/Psalm1\t__preamble\tbeta\n';
    expect(parseReferenceDump(output).map(describeSectionKey)).toEqual([
      describeSectionKey({ domain: 'missa', file: 'Sancti/10-07', section: 'Introitus' }),
      describeSectionKey({ domain: 'horas', file: 'Psalterium/Psalmi/Psalm1', section: '__preamble' }),
    ]);
  });

  test('une clé rendue deux fois : erreur', () => {
    const line = 'missa\tSancti/10-07\tIntroitus\talpha\n';
    expect(() => parseReferenceDump(line + line)).toThrow(/deux fois/);
  });

  test('sortie vide : aucune section', () => {
    expect(parseReferenceDump('')).toEqual([]);
  });
});

describe('parsePerlDiagnostics', () => {
  test('lit les diagnostics, garde les autres messages tels quels', () => {
    const stderr = [
      'diagnostic\tperl-version\tv5.38.2',
      'diagnostic\tfile-count\t12',
      'diagnostic\tsection-count\t34',
      'diagnostic\tpreamble-count\t2',
      'diagnostic\twarning-count\t0',
      'diagnostic\tunit-separator-count\t0',
      'diagnostic\tengine-error-length\tdeux',
      'diagnostic\traw-preamble-difference\thoras\tPsalterium/Psalmi/Psalm210',
      'Message libre de Perl',
      '',
    ].join('\r\n');
    expect(parsePerlDiagnostics(stderr)).toEqual({
      perlVersion: 'v5.38.2',
      fileCount: 12,
      sectionCount: 34,
      preambleCount: 2,
      warningCount: 0,
      unitSeparatorCount: 0,
      engineErrorLength: null,
      rawPreambleDifferences: [{ domain: 'horas', file: 'Psalterium/Psalmi/Psalm210' }],
      otherMessages: ['Message libre de Perl'],
    });
  });

  test('aucun diagnostic : valeurs nulles', () => {
    expect(parsePerlDiagnostics('').fileCount).toBeNull();
  });
});

/**
 * Erreur standard d'un passage de dump-sections.pl.
 * @param overrides Valeurs à changer ; `null` retire le diagnostic.
 */
function createStderr(overrides: Record<string, number | null> = {}): string {
  const values: Record<string, number | null> = {
    'file-count': 1,
    'section-count': 1,
    'preamble-count': 0,
    'warning-count': 0,
    'unit-separator-count': 0,
    'engine-error-length': 0,
    ...overrides,
  };
  return [
    'diagnostic\tperl-version\tv5.38.2',
    ...Object.entries(values)
      .filter(([, value]) => value !== null)
      .map(([name, value]) => `diagnostic\t${name}\t${value}`),
    '',
  ].join('\n');
}

const ONE_SECTION = 'missa\tSancti/10-07\tIntroitus\talpha\n';

describe('readDumpSectionsRun et listReferenceDumpProblems', () => {
  test('sortie complète, diagnostics attendus : sections et diagnostics rendus', () => {
    const { referenceSections, diagnostics } = readDumpSectionsRun({
      exitCode: 0,
      stdout: ONE_SECTION,
      stderr: createStderr(),
    });
    expect(referenceSections).toHaveLength(1);
    expect(diagnostics.warningCount).toBe(0);
  });

  test('Perl ne rend rien (sortie vide, code 0) : comparaison impossible', () => {
    expect(() => readDumpSectionsRun({ exitCode: 0, stdout: '', stderr: '' })).toThrow(/aucune section/);
    expect(() =>
      readDumpSectionsRun({ exitCode: 0, stdout: '', stderr: createStderr({ 'section-count': 0 }) }),
    ).toThrow(/aucune section/);
    expect(listReferenceDumpProblems(parsePerlDiagnostics(''), 0)).toEqual([
      'Perl n’a rendu aucune section.',
      'Perl annonce ? sections, 0 ont été lues.',
      'Diagnostic « warning-count » absent : le script Perl s’est arrêté avant la fin.',
      'Diagnostic « unit-separator-count » absent : le script Perl s’est arrêté avant la fin.',
      'Diagnostic « engine-error-length » absent : le script Perl s’est arrêté avant la fin.',
    ]);
  });

  test('avertissement, séparateur U+001F, $error : chacun rend la comparaison impossible', () => {
    for (const name of ['warning-count', 'unit-separator-count', 'engine-error-length']) {
      expect(() =>
        readDumpSectionsRun({ exitCode: 0, stdout: ONE_SECTION, stderr: createStderr({ [name]: 2 }) }),
      ).toThrow(new RegExp(`${name} vaut 2, attendu 0`));
    }
    expect(EXPECTED_PERL_PROBLEM_COUNTS.map((diagnostic) => diagnostic.expected)).toEqual([0, 0, 0]);
  });

  test('sections annoncées autres que lues, diagnostic absent, Perl en échec', () => {
    expect(() =>
      readDumpSectionsRun({ exitCode: 0, stdout: ONE_SECTION, stderr: createStderr({ 'section-count': 2 }) }),
    ).toThrow(/annonce 2 sections, 1 ont été lues/);
    expect(() =>
      readDumpSectionsRun({
        exitCode: 0,
        stdout: ONE_SECTION,
        stderr: createStderr({ 'engine-error-length': null }),
      }),
    ).toThrow(/« engine-error-length » absent/);
    expect(() => readDumpSectionsRun({ exitCode: 255, stdout: '', stderr: 'Message de Perl\n' })).toThrow(
      /Perl a échoué \(code 255\) :\nMessage de Perl/,
    );
  });
});

describe('listFolderArguments', () => {
  test('un argument « domaine:dossier » par dossier, la messe avant l’office', () => {
    expect(listFolderArguments({ horas: ['Sancti', 'Psalterium'], missa: ['Ordo'] }, [])).toEqual([
      'missa:Ordo',
      'horas:Sancti',
      'horas:Psalterium',
    ]);
  });

  test('dossier hors langue : « raw: », après les autres', () => {
    expect(
      listFolderArguments({ horas: ['Sancti'], missa: ['Ordo'] }, [
        { domain: 'horas', folder: 'Ordinarium' },
      ]),
    ).toEqual(['missa:Ordo', 'horas:Sancti', 'raw:horas:Ordinarium']);
  });
});
