// Pièces des sections [Commemoratio…] (orationes.pl, l. 300-336, 536-576) : coupe aux lignes « ! »,
// pièces écartées (octave, dimanche, vigile), clés. Titres de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import {
  computePieceKey,
  expandCommemorationTitles,
  isPieceOmitted,
  splitCommemorationPieces,
} from '../../src/commemorations/embedded-commemorations.ts';
import { createOccurrenceInput } from '../../src/precedence/occurrence-state.ts';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { createDecisionContext, createTestCalendarData } from '../support/calendar-data.ts';

const JULY = { year: 2026, month: 7, day: 7 };
const DECEMBER = { year: 2026, month: 12, day: 29 };

describe('pièces incluses', () => {
  it('coupe aux lignes « ! », sauf « !Oratio » ; les pièces suivantes perdent leur « ! » (split de DO)', () => {
    const text = '!Commemoratio prima\nAnt.\n!Oratio\nTextus\n!Commemoratio secunda\nV.';
    expect(splitCommemorationPieces(text)).toEqual([
      '!Commemoratio prima\nAnt.\n!Oratio\nTextus\n',
      'Commemoratio secunda\nV.',
    ]);
  });

  it('écarte une pièce vide, une octave ou un dimanche hors de l’octave de Noël, une vigile d’un saint', () => {
    expect(isPieceOmitted('  \n', { date: JULY, file: 'Sancti/07-07' })).toBe(true);
    expect(isPieceOmitted('!Commemoratio Octavæ\n', { date: JULY, file: 'Sancti/07-07' })).toBe(true);
    expect(isPieceOmitted('!Commemoratio Octavæ\n', { date: DECEMBER, file: 'Sancti/12-29' })).toBe(false);
    expect(isPieceOmitted('!Commemoratio Dominicæ\n', { date: JULY, file: 'Tempora/Pent06-0' })).toBe(true);
    expect(isPieceOmitted('!Commemoratio Vigiliæ\n', { date: JULY, file: 'Sancti/07-07' })).toBe(true);
    expect(isPieceOmitted('!Commemoratio Vigiliæ\n', { date: JULY, file: 'Sancti/08-14' })).toBe(false);
    expect(isPieceOmitted('!Commemoratio S. ficti\n', { date: JULY, file: 'Sancti/07-07' })).toBe(false);
  });

  it('clé : dimanche 3000, octave 7900 + indice, sinon 9900 + indice', () => {
    expect(computePieceKey('!Commemoratio Dominicæ', 1)).toBe(3000);
    expect(computePieceKey('!Commemoratio Octavæ', 2)).toBe(7902);
    expect(computePieceKey('!Commemoratio S. ficti', 3)).toBe(9903);
  });

  it('renvoi à une oraison : titre « !Commemoratio » et [Officium] du fichier, lignes neutres', () => {
    const data = createTestCalendarData({
      headers: [{ domain: 'horas', file: 'Sancti/07-08', section: 'Officium', text: 'S. Ficti' }],
    });
    const decisions = createDecisionContext();
    const candidates = computeCalendarCandidates(parseCivilDate('2026-07-07'), 'horas', data, decisions);
    const input = createOccurrenceInput(candidates, data, decisions);
    expect(expandCommemorationTitles('@Sancti/07-08:Oratio\n', input)).toBe(
      '!Commemoratio S. Ficti\nAnt.\n_\nV.\n_\n$Oremus\n_\n\n',
    );
    expect(expandCommemorationTitles('!Titulus proprius\n@Sancti/07-08:Oratio\n', input)).toMatch(
      /^!Titulus proprius\n\nAnt\./u,
    );
  });
});
