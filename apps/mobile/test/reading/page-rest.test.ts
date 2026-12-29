// Arrêt d'une page : qui l'a menée là, le lecteur ou la mise en page ?
import { describe, expect, it } from 'vitest';
import { isAtPlace, judgeRest, type PageRest } from '../../src/reading/page-rest.ts';

/** Page couchée, juste après un tour : la ligne tenue est à 3260. */
const TURNED: PageRest = {
  ...{ y: 3260, heldY: 3260, contentHeight: 8000, measuredHeight: 8000 },
  isSettling: true,
};

describe('téléphone tourné', () => {
  it('avant les nouvelles mesures, l’arrêt attend : la hauteur ne dit plus la même ligne', () => {
    expect(judgeRest({ ...TURNED, contentHeight: 8000, measuredHeight: 11_400 })).toBe('wait');
    expect(judgeRest({ ...TURNED, heldY: null, contentHeight: 11_400, measuredHeight: 8000 })).toBe('wait');
  });

  it('la même page mesurée deux fois n’est pas une page refaite', () => {
    expect(judgeRest({ ...TURNED, contentHeight: 8170.6669, measuredHeight: 8170.6665 })).toBe('keep');
  });

  it('la ligne à sa place se garde ; déplacée sans le lecteur, elle se remet', () => {
    expect(judgeRest(TURNED)).toBe('keep');
    expect(judgeRest({ ...TURNED, y: 3264 })).toBe('keep');
    expect(judgeRest({ ...TURNED, y: 3420 })).toBe('putBack');
    expect(judgeRest({ ...TURNED, y: 0 })).toBe('putBack');
  });
});

describe('le lecteur', () => {
  it('au doigt, plus aucune ligne n’est tenue : la nouvelle se relève', () => {
    expect(judgeRest({ ...TURNED, y: 5000, heldY: null, isSettling: false })).toBe('read');
    expect(judgeRest({ ...TURNED, y: 5000, heldY: null })).toBe('read');
  });

  it('par le lecteur d’écran, sans geste annoncé, une fois la page posée', () => {
    expect(judgeRest({ ...TURNED, y: 3900, isSettling: false })).toBe('read');
  });
});

it('à sa place : à quelques points près, moins d’une ligne', () => {
  expect(isAtPlace(100, 106)).toBe(true);
  expect(isAtPlace(100, 94)).toBe(true);
  expect(isAtPlace(100, 107)).toBe(false);
});
