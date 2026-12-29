import { describe, expect, test } from 'vitest';
import { FontError, readFontMetrics } from '../src/index.ts';
import { createTinyFont } from './support/fake-font.ts';

describe('readFontMetrics', () => {
  test('lit la hauteur, la profondeur et les largeurs', () => {
    const metrics = readFontMetrics(createTinyFont());
    expect(metrics.ascent).toBe(0.8);
    expect(metrics.descent).toBe(0.2);
    expect(metrics.measureWidth('a')).toBe(0.5);
    expect(metrics.measureWidth('b')).toBe(0.25);
    expect(metrics.measureWidth('é')).toBe(0.7);
    expect(metrics.measureWidth('-')).toBe(0.3);
    expect(metrics.measureWidth('aab')).toBe(1.25);
    expect(metrics.measureWidth('')).toBe(0);
  });

  test.each(['c', '`', 'z', 'ê', 'ǽ'])('refuse un caractère absent : %s', (character) => {
    expect(() => readFontMetrics(createTinyFont()).measureWidth(character)).toThrow(FontError);
  });

  test('refuse un fichier qui n’est pas une police', () => {
    expect(() => readFontMetrics(new TextEncoder().encode('pas une police'))).toThrow(FontError);
    expect(() => readFontMetrics(new Uint8Array())).toThrow(FontError);
  });
});
