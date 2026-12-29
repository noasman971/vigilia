import { describe, expect, it } from 'vitest';
import { cleanName } from '../../src/preferences/settings.ts';
import { describeNameState } from '../../src/screens/settings/canon-names.ts';

describe('noms au canon', () => {
  it('ôtent les espaces de trop, et rien d’autre', () => {
    expect(cleanName('  Ioanne   Paulo \n')).toBe('Ioanne Paulo');
    expect(cleanName('Leóne')).toBe('Leóne');
    expect(cleanName('  ')).toBe('');
  });

  it('disent ce que le canon affichera', () => {
    expect(describeNameState({ accusative: 'Leonem', ablative: 'Leone' })).toBe('Au canon : « Leone ».');
    expect(describeNameState({ accusative: '', ablative: ' ' })).toBe(
      'Aucun nom saisi : le texte garde « N. ».',
    );
  });

  it('disent la forme qui manque, sans la tirer de l’autre', () => {
    expect(describeNameState({ accusative: 'Leonem', ablative: '' })).toContain('Il manque l’ablatif');
    expect(describeNameState({ accusative: '', ablative: 'Leone' })).toContain('Il manque l’accusatif');
  });
});
