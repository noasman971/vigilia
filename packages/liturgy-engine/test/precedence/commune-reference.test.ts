// Commun d'un champ 3 de rang (`readCommuneReference`, port d'`extract_common`, `hc` l. 1589-1633,
// relu le 10 décembre 2026) : ses trois branches, sans le suffixe pascal ni les dossiers des ordres.
import { describe, expect, it } from 'vitest';
import { readCommuneReference } from '../../src/precedence/precedence.ts';

describe('readCommuneReference', () => {
  it('vrai commun : `ex` ou `vide`, nom du commun (C<n>, lettres, tirets et chiffres 1 à 3)', () => {
    expect(readCommuneReference('ex C11')).toEqual({ type: 'ex', name: 'C11' });
    expect(readCommuneReference('vide C2b-1')).toEqual({ type: 'vide', name: 'C2b-1' });
    expect(readCommuneReference('vide C10')).toEqual({ type: 'vide', name: 'C10' });
    expect(readCommuneReference('EX C4a')).toEqual({ type: 'EX', name: 'C4a' });
  });

  it('autre office du sanctoral (Sancti, SanctiM…) : `Sancti/<nom>`', () => {
    expect(readCommuneReference('vide Sancti/01-06')).toEqual({ type: 'vide', name: 'Sancti/01-06' });
    expect(readCommuneReference('ex SanctiM/08-15')).toEqual({ type: 'ex', name: 'Sancti/08-15' });
  });

  it('sinon, fichier du temporal (préfixe Tempora remis), ou nom gardé s’il cite Sancti ou Commune', () => {
    expect(readCommuneReference('vide Tempora/Nat1-0')).toEqual({ type: 'vide', name: 'Tempora/Nat1-0' });
    expect(readCommuneReference('ex Epi1-0')).toEqual({ type: 'ex', name: 'Tempora/Epi1-0' });
    expect(readCommuneReference('ex Commune/Propaganda')).toEqual({ type: 'ex', name: 'Commune/Propaganda' });
  });

  it('champ vide ou sans `ex` ni `vide` : aucun commun', () => {
    expect(readCommuneReference(null)).toBeNull();
    expect(readCommuneReference('')).toBeNull();
    expect(readCommuneReference('Titulus')).toBeNull();
  });
});
