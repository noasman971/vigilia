// Lectures de la messe, avec la vraie base : le missel latin dit où elles sont dans la Bible. Des références seulement.
import { expect, test } from 'vitest';
import { listMassReadings } from '../src/links/mass-readings.ts';
import { DEFAULT_CONTENT_PATHS } from '../src/paths.ts';

/** Vingt-huit ans de messes : dix secondes sur un poste au repos. */
const TIMEOUT = 180_000;

test(
  'chaque chapitre a ses messes, une fois chacune',
  () => {
    const readings = listMassReadings(DEFAULT_CONTENT_PATHS.publicDatabase);
    // La Toussaint.
    expect(readings.get('mt 5')).toContainEqual(['Sancti/11-01', 'Evangelium', 1, 12]);
    // Deux chapitres sous une même ligne, « Isa 60:6; 60:1 ».
    expect(readings.get('is 60')).toContainEqual(['Sancti/01-06', 'Graduale', 6, 6]);
    expect(readings.get('is 60')).toContainEqual(['Sancti/01-06', 'Graduale', 1, 1]);
    // Le quatrième dimanche après la Pentecôte, sans les féries qui redisent sa messe.
    const files = (readings.get('lc 5') ?? []).map(([file]) => file);
    expect(files).toContain('Tempora/Pent04-0');
    expect(files.filter((file) => /^Tempora\/Pent04-[1-6]/u.test(file))).toEqual([]);
  },
  TIMEOUT,
);
