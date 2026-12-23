// Lecture des arguments (lot P16 ; syntaxe de l'ADR 0008, section 9).
import { describe, expect, test } from 'vitest';
import { formatCivilDate } from '@vigilia/liturgy-engine';
import { parseCommandLine, type ParsedCommand } from '../src/index.ts';

/** Commande lue, ou échec du test. */
function parse(...args: string[]): ParsedCommand {
  const result = parseCommandLine(args);
  if (!result.ok) throw new Error(result.problems.join('\n'));
  return result.command;
}

describe('parseCommandLine', () => {
  test('day : valeurs par défaut', () => {
    const command = parse('day', '2026-10-07');
    if (command.name !== 'day') throw new Error('day attendu');
    expect(formatCivilDate(command.date)).toBe('2026-10-07');
    expect(command.explain).toBe(false);
    expect(command.json).toBe(false);
    expect(command.databasePath).toBeNull();
    expect(command.settings).toEqual({ policy: 'current', overrides: {} });
  });

  test('day : options avant ou après la date, valeurs séparées ou après « = »', () => {
    const command = parse(
      'day',
      '--policy=divinum-officium',
      '--explain',
      '2026-10-07',
      '--rubric',
      'roseVestments=do',
      '--rubric=massNumbersShown=choose-per-day',
      '--db',
      'x.sqlite',
      '--json',
    );
    expect(command).toMatchObject({
      name: 'day',
      explain: true,
      json: true,
      databasePath: 'x.sqlite',
      settings: {
        policy: 'divinum-officium',
        overrides: { roseVestments: 'do', massNumbersShown: 'choose-per-day' },
      },
    });
  });

  test('mass : numéro de messe et structure', () => {
    expect(parse('mass', '2026-12-25', '--mass-number', '3', '--structure')).toMatchObject({
      name: 'mass',
      massNumber: 3,
      structure: true,
      explain: false,
    });
    expect(parse('mass', '2026-12-25')).toMatchObject({ massNumber: null, structure: false });
  });

  test('aide', () => {
    expect(parse()).toEqual({ name: 'help' });
    expect(parse('help')).toEqual({ name: 'help' });
    expect(parse('mass', '--help')).toEqual({ name: 'help' });
  });

  test('la commande vient d’abord (ADR 0008, section 9)', () => {
    expect(parseCommandLine(['--json', 'day', '2026-10-07'])).toEqual({
      ok: false,
      problems: ['Commande inconnue : « --json ».'],
    });
  });

  test('« help » après la commande n’est pas l’aide', () => {
    const result = parseCommandLine(['day', 'help']);
    expect(result).toEqual({ ok: false, problems: [expect.stringMatching(/^Date illisible/u)] });
  });

  test('une option à valeur ne mange pas l’option suivante', () => {
    const result = parseCommandLine(['day', '2026-10-07', '--db', '--json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems).toContain('Valeur attendue après « --db ».');
  });

  test('valeur vide refusée, en ligne ou séparée, sans devenir un argument libre', () => {
    for (const args of [['--db='], ['--db', '']]) {
      expect(parseCommandLine(['day', '2026-10-07', ...args])).toEqual({
        ok: false,
        problems: ['Valeur attendue après « --db ».'],
      });
    }
  });
});
