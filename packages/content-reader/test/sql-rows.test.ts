// Lecture sûre des colonnes : toute valeur d'un autre type est une base incohérente (« corrupt »).
import { describe, expect, test } from 'vitest';
import { ContentDatabaseError } from '../src/index.ts';
import { readFlagColumn, readIntegerColumn, readTextColumn } from '../src/sql-rows.ts';

function codeOf(read: () => unknown): string | undefined {
  try {
    read();
  } catch (error) {
    return error instanceof ContentDatabaseError ? error.code : 'autre';
  }
  return undefined;
}

describe('colonnes', () => {
  test('texte', () => {
    expect(readTextColumn({ file: 'Sancti/10-07' }, 'file')).toBe('Sancti/10-07');
    expect(readTextColumn({ file: '' }, 'file')).toBe('');
    expect(codeOf(() => readTextColumn({ file: 3 }, 'file'))).toBe('corrupt');
    expect(codeOf(() => readTextColumn({ file: null }, 'file'))).toBe('corrupt');
    expect(codeOf(() => readTextColumn({}, 'file'))).toBe('corrupt');
  });

  test('entier : number ou bigint sûr', () => {
    expect(readIntegerColumn({ position: 4 }, 'position')).toBe(4);
    expect(readIntegerColumn({ position: 4n }, 'position')).toBe(4);
    expect(codeOf(() => readIntegerColumn({ position: 1.5 }, 'position'))).toBe('corrupt');
    expect(codeOf(() => readIntegerColumn({ position: '4' }, 'position'))).toBe('corrupt');
    expect(codeOf(() => readIntegerColumn({ position: 2n ** 60n }, 'position'))).toBe('corrupt');
  });

  test('drapeau : 0 ou 1 seulement', () => {
    expect(readFlagColumn({ is_day_dependent: 0 }, 'is_day_dependent')).toBe(false);
    expect(readFlagColumn({ is_day_dependent: 1 }, 'is_day_dependent')).toBe(true);
    expect(codeOf(() => readFlagColumn({ is_day_dependent: 2 }, 'is_day_dependent'))).toBe('corrupt');
    expect(codeOf(() => readFlagColumn({ is_day_dependent: true }, 'is_day_dependent'))).toBe('corrupt');
  });

  test('message en français, qui nomme la colonne', () => {
    expect(() => readTextColumn({ title: 7 }, 'title')).toThrow(/colonne « title » : number inattendu/);
  });
});
