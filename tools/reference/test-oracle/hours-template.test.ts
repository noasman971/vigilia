// Gabarits (`Ordinarium/*.txt`) : l'ordre des parties vient d'eux, et une partie qu'ils n'ont pas n'est pas dite. Un
// gabarit absent arrête le script : Divinum Officium, lui, rendrait une heure vide. L'essai se fait dans une copie
// réduite et temporaire ; celle du dépôt n'est jamais touchée. Des étiquettes et des appels, aucun texte liturgique.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import type { OracleHour, OracleHourName } from '../src/liturgy/hours-line.ts';
import { HOURS_ORACLE_SCRIPT_PATH } from '../src/liturgy/hours-paths.ts';
import { buildPerlEnvironment, runPerlToFile } from '../src/liturgy/run-oracle.ts';
import { useHoursOracle } from './support/hours-process.ts';
import { COPY, requirePerl } from './support/oracle-process.ts';

const runHours = useHoursOracle();

/** Une férie de prières : mercredi des Cendres 2026. */
const ASH_WEDNESDAY = '2026-02-18';
const found = new Map<OracleHourName, OracleHour>();
beforeAll(async () => {
  for (const hour of await runHours({ from: ASH_WEDNESDAY })) found.set(hour.hour, hour);
});

const MAJOR_HOUR_START = 'Incipit, Psalmi, Capitulum Hymnus Versus';
const LITTLE_HOUR = 'Incipit, Hymnus, Psalmi, Capitulum Responsorium Versus, Oratio, Conclusio';

describe('ordre des parties', () => {
  test.each([
    ['Matutinum', 'Incipit, Invitatorium, Hymnus, Psalmi cum lectionibus, Oratio, Conclusio'],
    ['Laudes', `${MAJOR_HOUR_START}, Canticum: Benedictus, Preces Feriales, Oratio, Conclusio`],
    [
      'Prima',
      'Incipit, Hymnus, Psalmi, Capitulum Responsorium Versus, Oratio, Martyrologium, De Officio Capituli, ' +
        'Lectio brevis, Conclusio',
    ],
    ['Tertia', LITTLE_HOUR],
    ['Sexta', LITTLE_HOUR],
    ['Nona', LITTLE_HOUR],
    ['Vespera', `${MAJOR_HOUR_START}, Canticum: Magnificat, Preces Feriales, Oratio, Conclusio`],
    [
      'Completorium',
      'Incipit, Lectio brevis, Psalmi, Hymnus, Capitulum Responsorium Versus, Canticum: Nunc dimittis, Oratio, ' +
        'Conclusio, Antiphona finalis B.M.V.',
    ],
  ] as const)('%s', (name, labels) => {
    expect(
      found
        .get(name)!
        .sections.map(({ label }) => label)
        .join(', '),
    ).toBe(labels);
  });
});

describe('mercredi des Cendres : les prières changent l’oraison qui les suit', () => {
  test.each(['Laudes', 'Vespera'] as const)('%s : des prières, sans « Dómine, exáudi »', (name) => {
    const { collect, preces } = found.get(name)!.content;
    expect(preces).toHaveLength(1);
    expect(collect).not.toContain('&Dominus_vobiscum');
  });

  test.each(['Tertia', 'Sexta', 'Nona'] as const)('%s : aucune prière, « Dómine, exáudi » dit', (name) => {
    const { collect, preces } = found.get(name)!.content;
    expect(preces).toEqual([]);
    expect(collect).toMatch(/^&Dominus_vobiscum\n/u);
  });
});

test('le texte affiché est sans balises HTML', () => {
  const displays = [...found.values()].flatMap(({ sections }) =>
    sections.map(({ display }) => display ?? ''),
  );
  expect(displays.join('\n')).toContain('<<Hymnus>>');
  expect(displays.filter((display) => /<br|<\/?span/iu.test(display))).toEqual([]);
});

test('gabarit absent : le script s’arrête, et le nomme', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-test-template-'));
  try {
    for (const path of ['web/cgi-bin', 'web/www/Tabulae', 'web/www/horas/Latin', 'web/www/missa/Latin']) {
      cpSync(join(COPY, path), join(directory, path), { recursive: true });
    }
    const run = await runPerlToFile({
      perlExecutable: requirePerl(),
      args: [HOURS_ORACLE_SCRIPT_PATH, '--from', ASH_WEDNESDAY, '--to', ASH_WEDNESDAY, '--hours', 'Tertia'],
      cwd: directory,
      env: buildPerlEnvironment(process.env),
      path: join(directory, 'hours.jsonl'),
      onLine: () => {},
    });
    expect(run.exitCode).not.toBe(0);
    expect(run.stderr).toMatch(/2026-02-18, Tertia : gabarit absent ou vide .*Ordinarium\/Minor\.txt/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
