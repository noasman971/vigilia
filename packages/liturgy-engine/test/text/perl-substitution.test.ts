// Substitutions des renvois à la façon de Perl, sans base : textes de remplissage.
// Tests déplacés de content-builder (divinum-officium-corpus.test.ts) au lot P03 de la phase 2.
import { describe, expect, test } from 'vitest';
import {
  applyInclusionSubstitutions,
  INCLUSION_PATTERN,
  parseInclusion,
  selectLines,
  substituteLikePerl,
  translatePerlPattern,
} from '../../src/index.ts';

describe('applyInclusionSubstitutions, à la façon de Perl', () => {
  const substitute = (text: string, substitutions: string) =>
    applyInclusionSubstitutions(text, substitutions).text;

  test('« $ » sans /m vaut aussi avant le saut de ligne final', () => {
    expect(substitute('alpha\nbeta\n', 's/$/!/')).toBe('alpha\nbeta!\n');
    expect(substitute('alpha\nbeta\n', 's/$/!/g')).toBe('alpha\nbeta!\n!');
    expect(substitute('alpha, beta\n', 's/\\, be.*a\\s$//')).toBe('alpha');
  });

  test('« $ » et « ^ » avec /m : pas de ligne de plus après le saut de ligne final pour « ^ »', () => {
    expect(substitute('alpha\nbeta\n', 's/$/_/gm')).toBe('alpha_\nbeta_\n_');
    expect(substitute('alpha\nbeta\n', 's/^/> /gm')).toBe('> alpha\n> beta\n');
  });

  test('« . » avec /s emporte le saut de ligne final', () => {
    expect(substitute('alpha\nbeta\n', 's/\\nbeta.*//s')).toBe('alpha');
  });

  test('« \\w » couvre les lettres accentuées', () => {
    expect(substitute('ánima, cetera\n', 's/\\w+\\, //')).toBe('cetera\n');
    expect(substitute('ánima cetera\n', 's/[\\w]+ //')).toBe('cetera\n');
  });

  test('ponctuation échappée, accolade littérale, propriété Unicode', () => {
    expect(substitute('alpha, beta\n', 's/\\,/;/')).toBe('alpha; beta\n');
    expect(substitute('alpha {x}\n', 's/{x}/y/')).toBe('alpha y\n');
    expect(substitute('alpha\n', 's/\\p{L}{2}/AL/')).toBe('ALpha\n');
    expect(substitute('alpha\n', 's/\\pL/A/')).toBe('Alpha\n');
  });

  test('remplacement : groupes, « $& », « \\n », casse (\\l, \\u, \\L, \\U, \\E), « \\$ »', () => {
    expect(substitute('Unum X Duo\n', 's/ X (.)/, \\l$1/')).toBe('Unum, duo\n');
    expect(substitute('unum duo\n', 's/(\\w+) (\\w+)/\\u$2 \\1/')).toBe('Duo unum\n');
    expect(substitute('alpha beta\n', 's/beta/[$&]/')).toBe('alpha [beta]\n');
    expect(substitute('alpha BETA\n', 's/(BETA)/\\L$1\\E!/')).toBe('alpha beta!\n');
    expect(substitute('alpha beta\n', 's/(beta)/\\U$1/')).toBe('alpha BETA\n');
    expect(substitute('alpha beta\n', 's/ beta/\\n\\$Beta/')).toBe('alpha\n$Beta\n');
  });

  test('sélection de lignes : « 2-3 », « !2 », champs vides de fin ôtés comme split de Perl', () => {
    expect(substitute('a\nb\nc\nd\n', '2-3')).toBe('b\nc\n');
    expect(substitute('a\nb\nc\nd\n', '!2')).toBe('a\nc\nd\n');
    expect(substitute('a\nb\n\n\n', '!1')).toBe('b\n');
  });

  // Résultats relevés le 9 décembre 2026 avec do_inclusion_substitutions recopiée de SetupString.pl
  // (l. 491-505) et le Perl de Git pour Windows.
  test('sélection à longueur négative : splice de Perl laisse autant de lignes à la fin', () => {
    const text = 'a\nb\nc\nd\ne\n';
    expect(substitute(text, '3-1')).toBe('c\nd\n');
    expect(substitute(text, '4-2')).toBe('d\n');
    expect(substitute(text, '!4-2')).toBe('a\nb\nc\ne\n');
    expect(substitute(text, '3-2')).toBe('\n');
    expect(substitute(text, '9-1')).toBe('\n');
  });

  test('fin « 0 » : fausse pour Perl, une seule ligne ; « 00 » est vraie', () => {
    const text = 'a\nb\nc\nd\ne\n';
    expect(substitute(text, '2-0')).toBe('b\n');
    expect(substitute(text, '1-0')).toBe('a\n');
    expect(substitute(text, '!2-0')).toBe('a\nc\nd\ne\n');
    expect(substitute(text, '2-00')).toBe('b\nc\nd\n');
  });
});

describe('applyInclusionSubstitutions : expressions refusées', () => {
  test('motif ou remplacement non pris en charge : texte inchangé, expression rendue', () => {
    expect(applyInclusionSubstitutions('alpha beta\n', 's/a\\bb//')).toEqual({
      text: 'alpha beta\n',
      rejectedSubstitutions: ['s/a\\bb//'],
    });
    expect(applyInclusionSubstitutions('alpha beta\n', 's/beta$nomen//').rejectedSubstitutions).toEqual([
      's/beta$nomen//',
    ]);
    expect(applyInclusionSubstitutions('alpha beta\n', 's/(?i)beta//').rejectedSubstitutions).toEqual([
      's/(?i)beta//',
    ]);
  });

  test('sélection qui commence à la ligne 0 : refusée, texte inchangé', () => {
    // Perl passerait dans la branche s/// sans motif et ôterait le premier nombre (« a1 » → « a »).
    for (const selection of ['0', '!0', '0-2', '00', '00-1']) {
      expect(applyInclusionSubstitutions('a1\nb\n', selection)).toEqual({
        text: 'a1\nb\n',
        rejectedSubstitutions: [selection],
      });
    }
    expect(applyInclusionSubstitutions('a\nb\n', '0 2')).toEqual({
      text: 'b\n',
      rejectedSubstitutions: ['0'],
    });
  });

  test('les autres expressions du renvoi s’appliquent dans l’ordre', () => {
    expect(applyInclusionSubstitutions('alpha\nbeta\n', '2 s/beta/$nomen/')).toEqual({
      text: 'beta\n',
      rejectedSubstitutions: ['s/beta/$nomen/'],
    });
    expect(applyInclusionSubstitutions('alpha\n', '')).toEqual({
      text: 'alpha\n',
      rejectedSubstitutions: [],
    });
  });
});

describe('parseInclusion', () => {
  test('fichier, section et substitutions, chacun facultatif', () => {
    expect(parseInclusion('@Commune/C1:Oratio:s/communis/propria/')).toEqual({
      file: 'Commune/C1',
      section: 'Oratio',
      substitutions: 's/communis/propria/',
    });
    expect(parseInclusion('@Commune/C1')).toEqual({
      file: 'Commune/C1',
      section: undefined,
      substitutions: undefined,
    });
    expect(parseInclusion('@:Oratio')).toEqual({
      file: undefined,
      section: 'Oratio',
      substitutions: undefined,
    });
    expect(parseInclusion('@Commune/C1:Oratio   ')?.section).toBe('Oratio');
  });

  test('« @Fichier::2 » : section omise, substitutions « :2 » (une sélection de ligne pour Perl)', () => {
    expect(parseInclusion('@Commune/C1::2')).toEqual({
      file: 'Commune/C1',
      section: undefined,
      substitutions: ':2',
    });
    expect(applyInclusionSubstitutions('a\nb\nc\n', ':2').text).toBe('b\n');
  });

  test('une ligne qui ne commence pas par « @ » n’est pas un renvoi', () => {
    expect(parseInclusion('Textus primus.')).toBeNull();
    expect(parseInclusion('  @Commune/C1')).toBeNull();
    expect(INCLUSION_PATTERN.test('  @Commune/C1')).toBe(true);
  });
});

describe('fonctions exportées pour le moteur', () => {
  test('translatePerlPattern : « $ » de fin, « \\w » Unicode, refus de « \\b »', () => {
    expect(translatePerlPattern('a$', false)).toBe(String.raw`a(?=\n?$)`);
    expect(translatePerlPattern('a$', true)).toBe('a$');
    expect(new RegExp(translatePerlPattern('^\\w+$', false)!, 'u').test('ánima')).toBe(true);
    expect(translatePerlPattern('a\\bb', false)).toBeNull();
  });

  test('selectLines et substituteLikePerl', () => {
    expect(selectLines('a\nb\nc\n', false, 2)).toBe('b\n');
    expect(selectLines('a\nb\nc\n', true, 1, 2)).toBe('c\n');
    expect(selectLines('a\nb\nc\nd\ne\n', false, 4, 2)).toBe('d\n');
    expect(() => selectLines('a\n', false, 0)).toThrow(RangeError);
    expect(() => selectLines('a\n', false, 1.5)).toThrow(RangeError);
    expect(substituteLikePerl('alpha beta\n', 'beta', 'gamma', '')).toBe('alpha gamma\n');
    expect(substituteLikePerl('alpha beta\n', 'beta', '$nomen', '')).toBeNull();
  });
});
