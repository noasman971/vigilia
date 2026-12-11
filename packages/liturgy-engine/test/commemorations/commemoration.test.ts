// Identifiants des mémoires (ADR 0008, section 8.4) : le moteur les produit dans la grammaire de la
// comparaison, par construction. Clés de DO : nombres écrits comme Perl, tri en chaînes ; nooctnat.
import { describe, expect, it } from 'vitest';
import {
  COMMEMORATION_ID_PATTERN,
  comparePerlStrings,
  formatPerlNumber,
  identifyCommemoratedOffice,
  identifyEmbeddedCommemoration,
  identifyVigil,
  isOutsideChristmasOctave,
  LITANIAE_MAJORES_ID,
  PROPAGATION_ID,
} from '../../src/commemorations/commemoration.ts';

describe('identifiants', () => {
  it('fichier commémoré : suffixe de messe ôté, dimanche de la messe écrit comme à l’office, alias', () => {
    expect(identifyCommemoratedOffice('Sancti/09-01')).toBe('Sancti/09-01');
    expect(identifyCommemoratedOffice('Sancti/12-25m2')).toBe('Sancti/12-25');
    expect(identifyCommemoratedOffice('Tempora/PentEpi4-0')).toBe('Tempora/Epi4-0');
    expect(identifyCommemoratedOffice('Commune/Propaganda')).toBe(PROPAGATION_ID);
    // Ligne T17 (20 octobre un dimanche) : chemin « Sancti/../ » normalisé (correction de P11 au lot P13).
    expect(identifyCommemoratedOffice('Sancti/../Commune/Propaganda')).toBe(PROPAGATION_ID);
  });

  it('texte inclus : alias de l’octave de Noël, des litanies, de la Propagation ; sinon #Commemoratio', () => {
    expect(identifyEmbeddedCommemoration('Sancti/12-26')).toBe('Tempora/Nat26');
    expect(identifyEmbeddedCommemoration('Sancti/12-28r')).toBe('Tempora/Nat28');
    expect(identifyEmbeddedCommemoration('Sancti/04-25')).toBe(LITANIAE_MAJORES_ID);
    expect(identifyEmbeddedCommemoration('Tempora/10-DUP')).toBe(PROPAGATION_ID);
    expect(identifyEmbeddedCommemoration('Tempora/Quad5-5Feria')).toBe('Tempora/Quad5-5Feria#Commemoratio');
    expect(identifyEmbeddedCommemoration('Sancti/12-25m2')).toBe('Sancti/12-25#Commemoratio');
    expect(identifyVigil('Sancti/08-14')).toBe('Sancti/08-14#Vigilia');
  });

  it('chaque identifiant suit la grammaire de la comparaison', () => {
    const ids = [
      identifyCommemoratedOffice('Sancti/12-25m2'),
      identifyCommemoratedOffice('Commune/Propaganda'),
      identifyEmbeddedCommemoration('Sancti/04-25'),
      identifyEmbeddedCommemoration('Tempora/Quad5-5Feria'),
      identifyVigil('Sancti/06-23'),
    ];
    for (const id of ids) expect(id).toMatch(COMMEMORATION_ID_PATTERN);
    expect('Sancti/09-01#Oratio').not.toMatch(COMMEMORATION_ID_PATTERN);
  });
});

describe('clés de DO', () => {
  it('nombre écrit comme Perl (%.15g)', () => {
    expect(formatPerlNumber(10000 - 4.9 * 1000 + 1)).toBe('5101');
    expect(formatPerlNumber(10000 - 1.1 * 1000 + 2)).toBe('8902');
    expect(formatPerlNumber(7900.5)).toBe('7900.5');
  });

  it('nombre inexact en JavaScript : arrondi à 15 chiffres, comme Perl', () => {
    expect(String(0.1 + 0.2)).toBe('0.30000000000000004');
    expect(formatPerlNumber(0.1 + 0.2)).toBe('0.3');
    expect(String(1.005 * 1000)).toBe('1004.9999999999999');
    expect(formatPerlNumber(1.005 * 1000)).toBe('1005');
  });

  it('tri en chaînes, comme sort keys de Perl', () => {
    expect(['9901', '10002', '3000', '8500'].sort(comparePerlStrings)).toEqual([
      '10002',
      '3000',
      '8500',
      '9901',
    ]);
  });

  it('nooctnat : vrai jusqu’au 24 décembre', () => {
    expect(isOutsideChristmasOctave({ month: 12, day: 24 })).toBe(true);
    expect(isOutsideChristmasOctave({ month: 12, day: 25 })).toBe(false);
    expect(isOutsideChristmasOctave({ month: 1, day: 1 })).toBe(true);
  });
});
