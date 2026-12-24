import { describe, expect, test } from 'vitest';
import { GabcError, readGabc } from '../src/index.ts';
import { TEST_SCALE } from './support/test-scale.ts';

const withHeader = (body: string): string => `name: Essai;\n%%\n${body}`;

describe('readGabc', () => {
  test('lit le titre, la mention, les syllabes et les notes de la gamme de test', () => {
    const score = readGabc(TEST_SCALE);
    expect(score.name).toBe('Gamme de test (pas un chant)');
    expect(score.annotation).toBe('test');
    expect(score.syllables.slice(0, 8)).toEqual(['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si', 'si']);
    expect(score.syllables).toContain('ital');
    expect(score.staffPositions.slice(0, 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 6, 5, 4]);
  });

  test.each([
    ['ga', [4, -2]],
    ['gvv', [4, 4]],
    ['gsss', [4, 4, 4]],
    ['hGFE', [5, 4, 3, 2]],
    ['ixi', [6]],
    ['g+', []],
    ['z0::f3', []],
    ["-g~_.'1", [4]],
  ])('notes de « %s »', (group, positions) => {
    expect(readGabc(withHeader(`(c4) do(c) re(${group})`)).staffPositions).toEqual([0, ...positions]);
  });

  test('réunit un accent écrit en deux signes, sans rien changer au texte', () => {
    const accent = String.fromCharCode(0x301);
    expect(readGabc(withHeader(`(c4) re${accent}(c)`)).syllables).toEqual(['ré']);
  });

  test.each([
    ['parenthèse oubliée', '(c4) do(c re(d)'],
    ['parenthèse en trop', '(c4) do(c)) re(d)'],
    ['texte sans notes à la fin', '(c4) do(c) re'],
    ['signe inconnu', '(c4) do(cQ)'],
    ['signe ignoré par exsurge', '(c4) do(cq)'],
    ['note hors de la portée', '(c4) do(n)'],
    ['signe spécial', '(c4) <sp>V/</sp>(c)'],
    ['balise inconnue', '(c4) <b>do</b>(c)'],
    ['balise non fermée', '(c4) <i>do(c)'],
    ['texte au-dessus', '(c4) do[alt:x](c)'],
    ['neumes anciens', '(c4) do(c|ta)'],
    ['sans clé', 'do(c)'],
    ['sans note', '(c4) do()'],
    ['vide', ''],
  ])('refuse : %s', (_case, body) => {
    expect(() => readGabc(withHeader(body))).toThrow(GabcError);
  });

  test.each([
    ['sans en-tête', '(c4) do(c)', /%%/],
    ['sans titre', 'mode: 1;\n%%\n(c4) do(c)', /name/],
    ['en-tête sans point-virgule', 'name: Essai\n%%\n(c4) do(c)', /illisible/],
    ['titre donné deux fois', 'name: A;\nname: B;\n%%\n(c4) do(c)', /deux fois/],
  ])('refuse : %s', (_case, source, message) => {
    expect(() => readGabc(source)).toThrow(message);
  });
});
