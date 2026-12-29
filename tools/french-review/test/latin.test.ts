import { describe, expect, it } from 'vitest';
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { findLatin, showLatin } from '../src/latin.ts';
import { fillerText } from './support/filler.ts';

const place = { domain: 'missa', file: 'Tempora/Essai', section: 'Oratio' } as const;
const lookup = createMemoryTextLookup([
  { ...place, text: 'TEXTUS FICTUS primus' },
  { ...place, text: 'TEXTUS FICTUS alter', variantCondition: 'rubrica ficta' },
]);

describe('findLatin', () => {
  it('trouve le latin de la section, tel que la base le donne', () => {
    expect(findLatin(lookup, fillerText('Oratio'))).toBe('TEXTUS FICTUS primus');
  });

  it('trouve la variante demandée, jamais une autre', () => {
    expect(findLatin(lookup, fillerText('Oratio', { condition: 'rubrica ficta' }))).toBe(
      'TEXTUS FICTUS alter',
    );
    expect(findLatin(lookup, fillerText('Oratio', { condition: 'autre' }))).toBeNull();
  });

  it('rend `null` si la section n’est pas dans la base', () => {
    expect(findLatin(lookup, fillerText('Secreta'))).toBeNull();
  });
});

describe('showLatin', () => {
  it('ôte les marques, et dit ce qui est rubrique, titre ou référence', () => {
    const latin = 'v. TEXTUS FICTUS\n!Ps 1:1\n!!Titulus fictus\nR. Responsum fictum.';
    expect(showLatin(latin, fillerText('Oratio'))).toEqual([
      { kind: 'said', text: 'TEXTUS FICTUS' },
      { kind: 'rubric', text: 'Ps 1:1' },
      { kind: 'heading', text: 'Titulus fictus' },
      { kind: 'said', text: '℟. Responsum fictum.' },
    ]);
  });

  it('montre tel quel ce qu’il ne sait pas développer, au lieu de le taire', () => {
    const shown = showLatin('$Per Dominum\n@Tempora/Fictus:Oratio', fillerText('Oratio'));
    expect(shown.map(({ kind }) => kind)).toEqual(['call', 'call']);
    expect(shown[0]?.text).toBe('$Per Dominum');
  });

  it('sépare le numéro d’un verset de son texte, et garde « Ant. » et « S. »', () => {
    const shown = showLatin('1:2 Versus fictus\nAnt. Antiphona ficta\nS. Vox ficta', fillerText('Oratio'));
    expect(shown.map(({ text }) => text)).toEqual([
      '1:2 Versus fictus',
      'Ant. Antiphona ficta',
      'S. Vox ficta',
    ]);
  });

  it('ne laisse pas de ligne vide', () => {
    expect(showLatin('TEXTUS\n_\nFICTUS\n', fillerText('Oratio')).map(({ text }) => text)).toEqual([
      'TEXTUS',
      'FICTUS',
    ]);
  });
});
