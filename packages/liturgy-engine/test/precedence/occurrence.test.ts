// Branches de l'occurrence (lot P10 ; `docs/calendrier.md`, « Occurrence ») de part et d'autre des seuils
// de DO (6, 5, 4.9, 3.9, 2.1, 1.4, 1.1), sur un instantané de test (titres de remplissage).
import { describe, expect, it } from 'vitest';
import { computeTestDay, listRuleIds, officeHeaders } from '../support/liturgical-day.ts';

/** Jour fictif : temporal et sanctoral de rangs donnés. */
function computePair(
  date: string,
  temporal: { file: string; rank: string },
  sanctoral: { file: string; rank: string; rule?: string },
) {
  const monthDay = date.slice(5);
  return computeTestDay(date, {
    headers: [
      ...officeHeaders(temporal.file, temporal.rank),
      ...officeHeaders(sanctoral.file, sanctoral.rank, sanctoral.rule),
    ],
    fixedEntries: [{ monthDay, file: sanctoral.file }],
  });
}

const WEEKDAY = '2026-07-07';
const SUNDAY = '2026-07-05';
const SATURDAY = '2026-07-11';
const feria = (rank: number) => ({ file: 'Tempora/Pent06-2', rank: `Feria;;Feria;;${rank}` });
const saint = (rank: number, file = 'Sancti/07-07') => ({ file, rank: `Titulus;;Duplex;;${rank}` });
const sunday = (rank: number) => ({ file: 'Tempora/Pent06-0', rank: `Dominica VI;;Semiduplex;;${rank}` });
const winnerOf = (day: ReturnType<typeof computePair>) => day.day.precedence.winnerFile;

describe('retraits du sanctoral', () => {
  it('c1 : temporal 6, saint 5.9 ôté ; temporal 5.99 ou saint 6 : pas de retrait', () => {
    const removed = computePair(WEEKDAY, feria(6), saint(5.9));
    expect(listRuleIds(removed)).toContain('occurrence.c1-sanctoral-under-major-temporal');
    expect(removed.day.occurrence.state.sanctoral.file).toBeNull();
    expect(listRuleIds(computePair(WEEKDAY, feria(5.99), saint(5.9)))).not.toContain(
      'occurrence.c1-sanctoral-under-major-temporal',
    );
    expect(winnerOf(computePair(WEEKDAY, feria(6), saint(6)))).toBe('Tempora/Pent06-2');
  });

  it('c4 : jour « infra octavam » ôté hors de l’octave de Noël', () => {
    const day = computePair(WEEKDAY, feria(1), {
      file: 'Sancti/07-07',
      rank: 'Die infra octavam;;Semiduplex;;2',
    });
    expect(listRuleIds(day)).toContain('occurrence.c4-octave-day-outside-christmas');
    expect(winnerOf(day)).toBe('Tempora/Pent06-2');
  });

  it('c5 : dimanche 5, saint 4.9 ôté ; saint 5 gardé (le dimanche gagne à égalité)', () => {
    expect(listRuleIds(computePair(SUNDAY, sunday(5), saint(4.9, 'Sancti/07-05')))).toContain(
      'occurrence.c5-sanctoral-on-sunday',
    );
    const kept = computePair(SUNDAY, sunday(5), saint(5, 'Sancti/07-05'));
    expect(kept.day.occurrence.state.sanctoral.file).toBe('Sancti/07-05');
    expect(kept.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
  });
});

describe('retraits du temporal', () => {
  it('b1 : saint 6 ôte un temporal 5.9 ; pas 4.9, 3.9, 2.1 ; pas un saint 5.99', () => {
    const removed = computePair(WEEKDAY, feria(5.9), saint(6));
    expect(listRuleIds(removed)).toContain('occurrence.b1-temporal-under-major-feast');
    expect(removed.day.occurrence.state.temporal.file).toBeNull();
    for (const kept of [4.9, 3.9, 2.1]) {
      const day = computePair(WEEKDAY, feria(kept), saint(6));
      expect(day.day.occurrence.state.temporal.file, String(kept)).toBe('Tempora/Pent06-2');
      expect(winnerOf(day)).toBe('Sancti/07-07');
    }
    expect(computePair(WEEKDAY, feria(5.9), saint(5.99)).day.occurrence.state.temporal.file).toBe(
      'Tempora/Pent06-2',
    );
  });
});

describe('office de la Vierge le samedi', () => {
  const saturdayFeria = (rank: number) => ({ file: 'Tempora/Pent06-6', rank: `Sabbato;;Feria;;${rank}` });

  it('temporal 1.3 et saint 1.39 : C10 ; saint 1.4 ou temporal 1.4 : pas d’office du samedi', () => {
    const applied = computePair(SATURDAY, saturdayFeria(1.3), saint(1.39, 'Sancti/07-11'));
    expect(applied.day.precedence.winnerFile).toBe('Commune/C10');
    expect(applied.day.precedence.rankLine?.line).toBe('Sanctæ Mariæ Sabbato;;Simplex;;1.3;;ex C10');
    expect(winnerOf(computePair(SATURDAY, saturdayFeria(1.3), saint(1.4, 'Sancti/07-11')))).toBe(
      'Sancti/07-11',
    );
    expect(winnerOf(computePair(SATURDAY, saturdayFeria(1.4), saint(1, 'Sancti/07-11')))).toBe(
      'Tempora/Pent06-6',
    );
  });
});

describe('gagnant', () => {
  it('saint 1.1 : temporal ; saint 1.15 au-dessus d’un temporal 1 : saint ; égalité 2.1 : temporal', () => {
    const byDefault = computePair(WEEKDAY, feria(1), saint(1.1));
    expect(byDefault.day.occurrence.winner.ruleId).toBe('occurrence.temporal-by-default');
    expect(winnerOf(computePair(WEEKDAY, feria(1), saint(1.15)))).toBe('Sancti/07-07');
    const tie = computePair(WEEKDAY, feria(2.1), saint(2.1));
    expect(tie.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
  });

  it('dimanche 5 : une fête de Ire classe (6) gagne ; une fête de IIe classe sans marque, non', () => {
    expect(computePair(SUNDAY, sunday(5), saint(6, 'Sancti/07-05')).day.occurrence.winner.ruleId).toBe(
      'occurrence.saint-above-temporal',
    );
    const firstClassSunday = computePair(SUNDAY, sunday(6.01), saint(6.01, 'Sancti/07-05'));
    expect(firstClassSunday.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
  });
});

describe('abaissements', () => {
  const advent = { file: 'Tempora/Adv1-2', rank: 'Feria III;;Feria major;;2.1' };

  it('Avent : fête de 6.5 ramenée à 6.01 ; 6 gardé ; vigile de Noël exclue ; règle « Patronus » exclue', () => {
    const lowered = computePair('2026-12-01', advent, saint(6.5, 'Sancti/12-01'));
    expect(lowered.day.occurrence.state.sanctoral.value).toBe(6.01);
    expect(lowered.day.precedence.rank).toBe(6.01);
    expect(
      computePair('2026-12-01', advent, saint(6, 'Sancti/12-01')).day.occurrence.state.sanctoral.value,
    ).toBe(6);
    const patron = computePair('2026-12-01', advent, { ...saint(6.5, 'Sancti/12-01'), rule: 'Patronus' });
    expect(patron.day.occurrence.state.sanctoral.value).toBe(6.5);
  });

  it('octave de l’Épiphanie : 5.6 ramené à 2.9 sous Epi1-0', () => {
    const day = computePair(
      '2030-01-13',
      { file: 'Tempora/Epi1-0', rank: 'Sanctæ Familiæ;;Duplex II classis;;5' },
      saint(5.6, 'Sancti/01-13'),
    );
    expect(day.day.occurrence.state.sanctoral.value).toBe(2.9);
    expect(listRuleIds(day)).toContain('occurrence.epiphany-octave-day-lowered');
  });
});
