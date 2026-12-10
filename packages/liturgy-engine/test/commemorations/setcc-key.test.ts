// Clés de setcc (missa/propers.pl, l. 402-428) : base tirée de la ligne de rang, chiffre d'occurrence
// (codes 1 et 11 : jamais produits en 1960, gardés par ce test), indice d'insertion ; Comkey= de la règle.
import { describe, expect, it } from 'vitest';
import { computeSetccKey } from '../../src/commemorations/setcc-key.ts';

describe('computeSetccKey', () => {
  it.each([
    ['Dominica fictiva;;Semiduplex Dominica II classis;;5', 2, '1000'],
    ['Feria ficta;;Feria major;;4.9', 2, '5000'],
    ['Dies ficta infra Octavam;;Semiduplex;;2', 2, '4000'],
    ['Vigilia commune;;Simplex;;1.5', 2, '6000'],
    ['Festum fictum;;Duplex II classis;;5', 2, '3300'],
    ['Festum fictum;;Duplex;;3', 2, '3500'],
    ['Commemoratio ficta;;Simplex;;1.1', 2, '8000'],
    ['Festum fictum;;Duplex;;3', 10, '8000'],
    ['Festum fictum;;Duplex;;3', 3, '6000'],
  ])('%s, code %s : %s', (rankLine, code, key) => {
    expect(computeSetccKey(rankLine, '', code, 0, false)).toBe(key);
  });

  it('dimanche des Missions : 99 pour un texte inclus ; indice ; Comkey=', () => {
    expect(computeSetccKey('Festum fictum;;Duplex;;3', '', 10, 2, true)).toBe('9902');
    expect(computeSetccKey('Festum fictum;;Duplex;;3', 'Comkey=12;', 2, 1, false)).toBe('1201');
  });

  it('codes 1 et 11 (mémoire « occurrente ») : chiffre 1 (l. 422-427)', () => {
    expect(computeSetccKey('Dominica fictiva;;Semiduplex;;5', '', 1, 0, false)).toBe('1010');
    expect(computeSetccKey('Festum fictum;;Duplex;;3', '', 11, 2, false)).toBe('8012');
    expect(computeSetccKey('Festum fictum;;Duplex;;3', '', 12, 2, false)).toBe('8002');
  });
});
