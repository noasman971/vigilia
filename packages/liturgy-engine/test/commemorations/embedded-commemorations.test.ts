// Pièces des sections [Commemoratio…] (orationes.pl, l. 299-338, 535-576) : coupe aux lignes « ! »,
// pièces écartées (octave, dimanche, vigile), clés ; renvois (oraison, « @Feria: », commun pascal). Titres
// de remplissage, aucun texte liturgique.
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
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';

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

describe('renvois développés pour leurs titres (or l. 975-1142)', () => {
  /** Contexte d'un jour, sur un instantané qui n'a que les sections données. */
  function createInput(date: string, headers: readonly TestHeader[]) {
    const data = createTestCalendarData({ headers });
    const decisions = createDecisionContext();
    const candidates = computeCalendarCandidates(parseCivilDate(date), 'horas', data, decisions);
    return createOccurrenceInput(candidates, data, decisions);
  }

  it('renvoi « @Feria: » : antienne et verset neutres, sans ligne « missing » (l. 982-993)', () => {
    const input = createInput('2026-07-07', []);
    expect(expandCommemorationTitles('!Commemoratio Feriæ\n@Feria:Ant\n', input)).toBe(
      '!Commemoratio Feriæ\n_\nAnt.\n_\nV.\n_\n\n',
    );
  });

  it('temps pascal : un renvoi au commun C2 lit C2p (l. 994)', () => {
    const headers: TestHeader[] = [
      { domain: 'horas', file: 'Commune/C2', section: 'Officium', text: 'Communis ficti' },
      { domain: 'horas', file: 'Commune/C2p', section: 'Officium', text: 'Communis ficti paschalis' },
    ];
    const title = (date: string) =>
      expandCommemorationTitles('@Commune/C2:Oratio\n', createInput(date, headers)).split('\n')[0];
    expect(title('2026-04-14')).toBe('!Commemoratio Communis ficti paschalis');
    expect(title('2026-07-07')).toBe('!Commemoratio Communis ficti');
  });
});
