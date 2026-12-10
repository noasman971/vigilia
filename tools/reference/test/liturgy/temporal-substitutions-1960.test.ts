// Filtre des lignes 1960 de Tabulae/Tempora/Generale.txt, sur un fichier factice (noms inventés).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  TEMPORAL_SUBSTITUTIONS_SOURCE_PATH,
  readTemporalSubstitutions1960,
  selectTemporalSubstitutions1960,
} from '../../src/liturgy/temporal-substitutions-1960.ts';

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/** Fichier factice au format de Generale.txt, fins de ligne CRLF et marque d'ordre des octets. */
const SAMPLE = [
  `${BYTE_ORDER_MARK}C99-01=Votive/Fictum;;1960 Newcal`,
  'Tempora/Fict1-0=Tempora/Fict1-0o;;1570',
  'Tempora/Fict2-0=Tempora/Fict2-0r;;1960 Newcal',
  'Tempora/Fict3-0=Tempora/Fict3-0r',
  'Tempora/Fict4-0=Tempora/Fict4-0r ;; DA',
  'Tempora/Fict5-0=Tempora/Fict5-0a;;1960',
  'Tempora/Fict6-0=Tempora/Fict6-0r;;19601',
  '',
  'Tempora/Fict5-0=Tempora/Fict5-0b;;1960',
].join('\r\n');

describe('selectTemporalSubstitutions1960', () => {
  test('lignes sans version ou dont la version contient « 1960 » (sans \\b) ; dernière valeur gardée', () => {
    expect(selectTemporalSubstitutions1960(SAMPLE).substitutions).toEqual([
      { line: 3, from: 'Tempora/Fict2-0', to: 'Tempora/Fict2-0r' },
      { line: 4, from: 'Tempora/Fict3-0', to: 'Tempora/Fict3-0r' },
      { line: 7, from: 'Tempora/Fict6-0', to: 'Tempora/Fict6-0r' },
      { line: 9, from: 'Tempora/Fict5-0', to: 'Tempora/Fict5-0b' },
    ]);
  });

  test('version fausse pour Perl (« 0 », vide) : ligne gardée, comme par « !$ver » ; « 00 » ne l’est pas', () => {
    const text = [
      'Tempora/Fict1-0=Tempora/Fict1-0r;;0',
      'Tempora/Fict2-0=Tempora/Fict2-0r ;; 0',
      'Tempora/Fict3-0=Tempora/Fict3-0r;;',
      'Tempora/Fict4-0=Tempora/Fict4-0r;;00',
    ].join('\n');
    expect(selectTemporalSubstitutions1960(text).substitutions).toEqual([
      { line: 1, from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0r' },
      { line: 2, from: 'Tempora/Fict2-0', to: 'Tempora/Fict2-0r' },
      { line: 3, from: 'Tempora/Fict3-0', to: 'Tempora/Fict3-0r' },
    ]);
  });

  test('clé hors du temporal écartée et notée, marque d’ordre des octets ôtée', () => {
    expect(selectTemporalSubstitutions1960(SAMPLE).excluded).toEqual([
      { line: 1, from: 'C99-01', to: 'Votive/Fictum' },
    ]);
  });

  test('ligne gardée sans « = » : erreur (le hachage de Divinum Officium serait décalé)', () => {
    expect(() => selectTemporalSubstitutions1960('Tempora/Fict1-0;;1960')).toThrow(
      /ligne 1 : « = » attendu/u,
    );
  });

  test('ligne écartée par sa version : jamais lue, même sans « = »', () => {
    expect(selectTemporalSubstitutions1960('Tempora/Fict1-0;;1570')).toEqual({
      substitutions: [],
      excluded: [],
    });
  });
});

describe('readTemporalSubstitutions1960', () => {
  let directory = '';
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  test('lit le fichier de la copie et note source, commit et version', () => {
    directory = mkdtempSync(join(tmpdir(), 'vigilia-temporal-'));
    const path = join(directory, ...TEMPORAL_SUBSTITUTIONS_SOURCE_PATH.split('/'));
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, SAMPLE);
    const file = readTemporalSubstitutions1960(directory, 'a'.repeat(40));
    expect(file).toMatchObject({
      schema: 1,
      source: 'web/www/Tabulae/Tempora/Generale.txt',
      divinumOfficiumCommit: 'a'.repeat(40),
      version: 'Rubrics 1960 - 1960',
    });
    expect(file.substitutions).toHaveLength(4);
    expect(file.excluded).toHaveLength(1);
  });
});
