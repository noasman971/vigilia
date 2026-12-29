// Images de profil : au choix une seule fois, et assez grandes pour couvrir leur rond.
import { describe, expect, test } from 'vitest';
import { EMPTY_PERSONAL } from '../../../src/personal/personal.ts';
import { findPortrait, placePortrait, PORTRAITS } from '../../../src/screens/me/portraits.ts';

describe('PORTRAITS', () => {
  test('douze images, chacune sa gravure et son nom ; celle du départ en fait partie', () => {
    expect(new Set(PORTRAITS.map(({ gravure }) => gravure)).size).toBe(12);
    expect(new Set(PORTRAITS.map(({ label }) => label)).size).toBe(12);
    expect(PORTRAITS.map(({ gravure }) => gravure)).toContain(EMPTY_PERSONAL.portrait);
  });

  test('chacune couvre son rond : aucun bord vide', () => {
    for (const portrait of PORTRAITS) {
      const { width, height, left, top } = placePortrait(portrait, 100);
      expect(Math.max(left, top), portrait.label).toBeLessThanOrEqual(0);
      expect(Math.min(left + width, top + height), portrait.label).toBeGreaterThanOrEqual(100 - 1e-9);
    }
  });

  test('une image qui n’est plus au choix laisse la première', () => {
    expect(findPortrait('f-joseph').label).toBe('Saint Joseph');
    expect(findPortrait('decouvrir' as never)).toBe(PORTRAITS[0]);
  });
});
