// Classe du jour (`rankname`, lot P10 ; `docs/calendrier.md`, « Classe ») : branches et libellés lus dans
// `Psalterium/Comment` (sections de remplissage de `CLASS_COMMENT`, identiques à celles de 1960).
import { describe, expect, it } from 'vitest';
import { computeTestDay, officeHeaders } from '../support/liturgical-day.ts';

/** Classe d'un jour dont le temporal est seul. */
function classOf(date: string, file: string, rank: string) {
  return computeTestDay(date, { headers: officeHeaders(file, rank) }).day.liturgicalClass;
}

describe('classe du jour', () => {
  it('partie entière du rang : 6.01 → I, 5.4 → II, 3 → III, 1.3 → IV', () => {
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Festum;;Duplex;;6.01')).toEqual({
      classNumber: 1,
      label: 'I. classis',
      branch: 'rank',
    });
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Festum;;Duplex;;5.4').classNumber).toBe(2);
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Festum;;Duplex;;3').classNumber).toBe(3);
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Festum;;Duplex;;1.3').classNumber).toBe(4);
  });

  it('férie : 4.9 → II ; 2.1 → III ; 1 → IV ; rang 0 → « Feria », sans classe', () => {
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Feria;;Feria;;4.9')).toMatchObject({
      classNumber: 2,
      branch: 'feria',
    });
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Feria;;Feria;;2.1').label).toBe('III. classis');
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Feria;;Feria;;1').label).toBe('IV. classis');
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'Feria;;Feria;;0')).toEqual({
      classNumber: null,
      label: 'Feria',
      branch: 'feria',
    });
  });

  it('17 au 24 décembre en semaine : II ; jours d’octave de Pâques : Dies Octavæ I. classis', () => {
    expect(classOf('2026-12-21', 'Tempora/Adv4-1', 'Feria II;;Feria major;;4.9')).toMatchObject({
      label: 'II. classis',
      branch: 'advent-greater-feria',
    });
    expect(classOf('2026-04-07', 'Tempora/Pasc0-2', 'Feria III;;Duplex;;7')).toEqual({
      classNumber: 1,
      label: 'Dies Octavæ I. classis',
      branch: 'paschal-octave',
    });
  });

  it('vigiles : de l’Épiphanie, II ; « In Vigilia » de rang 2.5 ou moins, IV', () => {
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'In Vigilia Epiphaniæ;;Semiduplex;;4.9')).toEqual({
      classNumber: 2,
      label: 'III. classis Vigilia II. classis',
      branch: 'epiphany-vigil',
    });
    expect(classOf('2026-07-07', 'Tempora/Pent06-2', 'In Vigilia S. N.;;Simplex;;1.5')).toMatchObject({
      classNumber: 4,
      branch: 'simple-vigil',
    });
  });
});
