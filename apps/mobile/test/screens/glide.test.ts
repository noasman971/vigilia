import { describe, expect, it } from 'vitest';
import { glide } from '../../src/screens/installation/glide.ts';

describe('glide', () => {
  it('avance à vitesse constante, sans dépasser', () => {
    expect(glide(0.1, 0.3, 0.5)).toBeCloseTo(0.2);
    expect(glide(0.1, 0.3, -1)).toBe(0.1);
    expect(glide(0.1, 0.3, 4)).toBe(0.3);
  });

  it('finit exactement au but : la boucle d’images s’arrête', () => {
    expect(glide(0.1, 0.48, 1)).toBe(0.48);
  });
});
