// Options et codes de sortie de « liturgie:comparer ».
import { describe, expect, it } from 'vitest';
import { resolveRepositoryPath } from '../../src/paths.ts';
import {
  LITURGY_EXIT_CODES,
  chooseLiturgyExitCode,
  readLiturgyCommandOptions,
} from '../../src/liturgy/liturgy-command.ts';

describe('readLiturgyCommandOptions', () => {
  it('rapport par défaut, dans .cache/reference/liturgy', () => {
    const options = readLiturgyCommandOptions([]);
    expect(options).toMatchObject({ mode: 'report', policy: null, decision: null });
    expect(options.output).toBe(resolveRepositoryPath('.cache/reference/liturgy'));
    expect(options.oracle).toBe(resolveRepositoryPath('.cache/reference/liturgy/oracle'));
    expect(options.base).toBe(resolveRepositoryPath('content/build/public.sqlite'));
  });

  it('lit chaque mode et les chemins relatifs à la racine du dépôt', () => {
    expect(readLiturgyCommandOptions(['--check']).mode).toBe('check');
    expect(readLiturgyCommandOptions(['--update-expected-counts']).mode).toBe('update-expected-counts');
    expect(readLiturgyCommandOptions(['--policy', 'written-rubrics'])).toMatchObject({
      mode: 'policy',
      policy: 'written-rubrics',
    });
    expect(readLiturgyCommandOptions(['--decision', 'occurrenceTable=rubricae'])).toMatchObject({
      mode: 'decision',
      decision: { decisionId: 'occurrenceTable', option: 'rubricae' },
    });
    expect(readLiturgyCommandOptions(['--check', '--output', 'x/y']).output).toBe(
      resolveRepositoryPath('x/y'),
    );
  });

  it('refuse deux modes, une politique ou une décision mal écrite, un argument inconnu', () => {
    const cases = [
      ['--check', '--update-expected-counts'],
      ['--check', '--policy', 'current'],
      ['--policy', 'autre'],
      ['--decision', 'occurrenceTable'],
      ['--decision', 'Occurrence=do'],
      ['--output'],
      ['--inconnu'],
    ];
    for (const args of cases)
      expect(() => readLiturgyCommandOptions(args)).toThrow(/Usage|ne vont pas|ne vaut/u);
  });

  it('--update-expected-counts ne vaut qu’avec la base et l’oracle par défaut', () => {
    expect(() => readLiturgyCommandOptions(['--update-expected-counts', '--base', 'autre.sqlite'])).toThrow(
      /ne vaut que pour la base publique/u,
    );
    expect(() => readLiturgyCommandOptions(['--update-expected-counts', '--oracle', 'autre'])).toThrow(
      /ne vaut que pour la base publique/u,
    );
  });
});

describe('chooseLiturgyExitCode', () => {
  it('code 1 seulement avec --check et un problème', () => {
    expect(chooseLiturgyExitCode('check', 0)).toBe(LITURGY_EXIT_CODES.success);
    expect(chooseLiturgyExitCode('check', 2)).toBe(LITURGY_EXIT_CODES.checkFailed);
    expect(chooseLiturgyExitCode('report', 2)).toBe(LITURGY_EXIT_CODES.success);
    expect(chooseLiturgyExitCode('update-expected-counts', 2)).toBe(LITURGY_EXIT_CODES.success);
  });
});
