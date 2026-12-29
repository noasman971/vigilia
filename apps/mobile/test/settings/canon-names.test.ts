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
    expect(describeNameState('popeName', { accusative: 'Leonem', ablative: 'Leone' })).toBe(
      'Au canon : « Leone », et « Léon » en français.',
    );
    expect(describeNameState('bishopName', { accusative: '', ablative: ' ' })).toBe(
      'Aucun nom saisi : le texte garde « N. ».',
    );
  });

  it('un autre nom, ou celui de l’évêque, ne se dit qu’en latin : l’app n’en tire aucun français', () => {
    const inLatinOnly = (name: string) => `Au canon, en latin : « ${name} ». Le français garde « N. ».`;
    expect(describeNameState('popeName', { accusative: 'Nomen', ablative: 'Nomine' })).toBe(
      inLatinOnly('Nomine'),
    );
    expect(describeNameState('bishopName', { accusative: 'Leonem', ablative: 'Leone' })).toBe(
      inLatinOnly('Leone'),
    );
  });

  it('disent la forme qui manque, sans la tirer de l’autre', () => {
    expect(describeNameState('popeName', { accusative: 'Leonem', ablative: '' })).toContain(
      'Il manque l’ablatif',
    );
    expect(describeNameState('popeName', { accusative: '', ablative: 'Leone' })).toContain(
      'Il manque l’accusatif',
    );
  });
});
