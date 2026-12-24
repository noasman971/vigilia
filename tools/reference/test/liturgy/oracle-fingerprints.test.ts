// Empreintes par unité de l'oracle, sur des lignes factices : ni Perl ni texte liturgique.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  buildLineFingerprints,
  compareLineFingerprints,
  computeSha256Label,
  computeUnitFingerprints,
  readLineFingerprints,
  writeLineFingerprints,
  type LineFingerprintsFile,
} from '../../src/liturgy/oracle-fingerprints.ts';
import {
  createMassLine,
  createOfficeLine,
  createOrdinaryLines,
  createProperLine,
  toCanonicalJson,
} from './oracle-fixtures.ts';

function sha16(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

const PROPER_LINES = [
  toCanonicalJson(createProperLine('2026-11-02', { section: 'Introitus', massNumber: 1 })),
  toCanonicalJson(
    createProperLine('2026-11-02', { section: 'Oratio', massNumber: 1, text: 'Textus secundus.' }),
  ),
  toCanonicalJson(createProperLine('2026-11-02', { section: 'Introitus', massNumber: 2 })),
];

describe('computeUnitFingerprints', () => {
  test('les sections d’une messe forment une unité ; chaque ligne compte avec son « \\n »', () => {
    const units = computeUnitFingerprints(`${PROPER_LINES.join('\n')}\n`, 'propers');
    expect(units).toEqual({
      '2026-11-02|propers:1': sha16(`${PROPER_LINES[0]}\n${PROPER_LINES[1]}\n`),
      '2026-11-02|propers:2': sha16(`${PROPER_LINES[2]}\n`),
    });
  });

  test('office : une unité par date ; messe : une par date et par messe', () => {
    const office = toCanonicalJson(createOfficeLine('2026-01-02'));
    expect(Object.keys(computeUnitFingerprints(`${office}\n`, 'horas'))).toEqual(['2026-01-02|horas']);
    const masses = [1, 2].map((massNumber) => toCanonicalJson(createMassLine('2026-01-02', { massNumber })));
    expect(Object.keys(computeUnitFingerprints(masses.join('\n'), 'missa'))).toEqual([
      '2026-01-02|missa:1',
      '2026-01-02|missa:2',
    ]);
  });

  test('ordinaire : une unité par messe ; un texte ou une prière qui change se voit, sa place non', () => {
    const compute = (prayer: string, scripts: Record<string, string>) => {
      const masses = Object.entries(scripts).map(([date, script]) => ({ date, script, calls: {} }));
      const lines = createOrdinaryLines({ '$Oratio ficta': prayer }, masses).map(toCanonicalJson);
      return computeUnitFingerprints(`${lines.join('\n')}\n`, 'ordinary');
    };
    const reference = compute('Textus.', { '2026-01-01': 'Primus.', '2026-01-02': 'Primus.' });
    expect(Object.keys(reference)).toEqual(['2026-01-01|ordinary:1', '2026-01-02|ordinary:1']);
    // Même texte défini plus tôt ou plus tard : la seconde messe garde son empreinte.
    const moved = compute('Textus.', { '2026-01-01': 'Secundus.', '2026-01-02': 'Primus.' });
    expect(moved['2026-01-02|ordinary:1']).toBe(reference['2026-01-02|ordinary:1']);
    expect(moved['2026-01-01|ordinary:1']).not.toBe(reference['2026-01-01|ordinary:1']);
    const prayed = compute('Alter.', { '2026-01-01': 'Primus.', '2026-01-02': 'Primus.' });
    expect(prayed['2026-01-01|ordinary:1']).not.toBe(reference['2026-01-01|ordinary:1']);
    expect(prayed['2026-01-02|ordinary:1']).not.toBe(reference['2026-01-02|ordinary:1']);
  });

  test('ligne sans date : erreur', () => {
    expect(() => computeUnitFingerprints('{"massNumber":null}\n', 'horas')).toThrow(/date/u);
  });
});

describe('buildLineFingerprints', () => {
  let directory = '';
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  test('sortie connue avec la même empreinte : reprise sans relire le fichier', () => {
    const previous: LineFingerprintsFile = {
      schema: 1,
      platform: 'win32-x64',
      divinumOfficiumCommit: 'c'.repeat(40),
      outputs: {
        'horas-2026.jsonl': {
          kind: 'horas',
          sha256: `sha256:${'1'.repeat(64)}`,
          units: { a: '0'.repeat(16) },
        },
      },
    };
    const file = buildLineFingerprints({
      platform: 'win32-x64',
      divinumOfficiumCommit: 'c'.repeat(40),
      outputs: [
        {
          fileName: 'horas-2026.jsonl',
          kind: 'horas',
          path: 'absent.jsonl',
          sha256: `sha256:${'1'.repeat(64)}`,
        },
      ],
      previous,
    });
    expect(file.outputs).toEqual(previous.outputs);
  });

  test('empreinte de fichier changée : unités recalculées ; fichier relu après écriture', () => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-fingerprints-'));
    const content = `${PROPER_LINES.join('\n')}\n`;
    const path = join(directory, 'propers-2026.jsonl');
    writeFileSync(path, content);
    const file = buildLineFingerprints({
      platform: 'linux-x64',
      divinumOfficiumCommit: 'c'.repeat(40),
      outputs: [
        { fileName: 'propers-2026.jsonl', kind: 'propers', path, sha256: computeSha256Label(content) },
      ],
      previous: null,
    });
    expect(Object.keys(file.outputs['propers-2026.jsonl']?.units ?? {})).toHaveLength(2);
    const written = join(directory, 'oracle-line-fingerprints.json');
    writeLineFingerprints(written, file);
    expect(readLineFingerprints(written)).toEqual(file);
    expect(readLineFingerprints(join(directory, 'absent.json'))).toBeNull();
  });
});

describe('compareLineFingerprints', () => {
  function createFile(platform: string, outputs: LineFingerprintsFile['outputs']): LineFingerprintsFile {
    return { schema: 1, platform, divinumOfficiumCommit: 'c'.repeat(40), outputs };
  }
  const sha = `sha256:${'2'.repeat(64)}`;

  test('jours qui diffèrent, groupés par date ; sorties d’un seul côté listées à part', () => {
    const reference = createFile('linux-x64', {
      'horas-2026.jsonl': {
        kind: 'horas',
        sha256: sha,
        units: { '2026-01-01|horas': 'a'.repeat(16), '2026-01-02|horas': 'b'.repeat(16) },
      },
      'missa-2026.jsonl': { kind: 'missa', sha256: sha, units: { '2026-01-02|missa:1': 'c'.repeat(16) } },
      'horas-2027.jsonl': { kind: 'horas', sha256: sha, units: {} },
    });
    const candidate = createFile('win32-x64', {
      'horas-2026.jsonl': {
        kind: 'horas',
        sha256: sha,
        units: { '2026-01-01|horas': 'a'.repeat(16), '2026-01-02|horas': 'f'.repeat(16) },
      },
      'missa-2026.jsonl': { kind: 'missa', sha256: sha, units: { '2026-01-02|missa:2': 'c'.repeat(16) } },
      'missa-2025.jsonl': { kind: 'missa', sha256: sha, units: {} },
    });
    expect(compareLineFingerprints(reference, candidate)).toEqual({
      comparedOutputs: ['horas-2026.jsonl', 'missa-2026.jsonl'],
      onlyInReference: ['horas-2027.jsonl'],
      onlyInCandidate: ['missa-2025.jsonl'],
      differingDays: [
        { date: '2026-01-02', units: ['2026-01-02|horas', '2026-01-02|missa:1', '2026-01-02|missa:2'] },
      ],
    });
  });

  test('deux fichiers égaux : aucun jour', () => {
    const file = createFile('win32-x64', {
      'horas-2026.jsonl': { kind: 'horas', sha256: sha, units: { x: 'a'.repeat(16) } },
    });
    expect(compareLineFingerprints(file, file).differingDays).toEqual([]);
  });
});
