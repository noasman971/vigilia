// Clés de setcc (missa/propers.pl, l. 401-420) : base tirée de la ligne de rang, chiffre d'occurrence,
// indice d'insertion ; Comkey= de la règle.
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
});
