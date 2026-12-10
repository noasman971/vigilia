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

  it('dimanche 5 : une fête de Ire classe (6) gagne ; une fête de IIe classe (5) sans marque, non', () => {
    expect(computePair(SUNDAY, sunday(5), saint(6, 'Sancti/07-05')).day.occurrence.winner.ruleId).toBe(
      'occurrence.saint-above-temporal',
    );
    const secondClassFeast = computePair(SUNDAY, sunday(5), saint(5, 'Sancti/07-05'));
    expect(secondClassFeast.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
    expect(winnerOf(secondClassFeast)).toBe('Tempora/Pent06-0');
    const firstClassSunday = computePair(SUNDAY, sunday(6.01), saint(6.01, 'Sancti/07-05'));
    expect(firstClassSunday.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
  });

  describe('messe : vigile en Avent (hc l. 508-511, propre à DO)', () => {
    // 2027-11-29, lundi de la Ire semaine de l'Avent : vigile de S. André (titres de remplissage).
    const vigil = { file: 'Sancti/11-29', rank: 'In Vigilia;;Vigilia;;1.5' };
    const feria = { file: 'Tempora/Adv1-1', rank: 'Feria II Adventus;;Feria major;;2.1' };
    const ember = { file: 'Tempora/Adv1-1', rank: 'Feria Quattuor Temporum Adventus;;Feria major;;2.1' };

    it('à la messe, la vigile gagne ; à l’office, le temporal', () => {
      const mass = computeTestDay(
        '2027-11-29',
        {
          headers: [...officeHeaders(feria.file, feria.rank), ...officeHeaders(vigil.file, vigil.rank)],
          fixedEntries: [{ monthDay: '11-29', file: vigil.file }],
        },
        { domain: 'missa' },
      );
      expect(mass.day.occurrence.winner.ruleId).toBe('occurrence.advent-vigil-mass');
      expect(mass.day.precedence.winnerFile).toBe('Sancti/11-29');
      const office = computePair('2027-11-29', feria, vigil);
      expect(office.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
      expect(office.day.precedence.winnerFile).toBe('Tempora/Adv1-1');
    });

    it('aux Quatre-Temps, le temporal gagne aussi à la messe', () => {
      const day = computeTestDay(
        '2027-11-29',
        {
          headers: [...officeHeaders(ember.file, ember.rank), ...officeHeaders(vigil.file, vigil.rank)],
          fixedEntries: [{ monthDay: '11-29', file: vigil.file }],
        },
        { domain: 'missa' },
      );
      expect(day.day.occurrence.winner.ruleId).toBe('occurrence.temporal-not-outranked');
    });
  });
});

describe('garde des retraits (hc l. 239)', () => {
  // 2030-06-23, dimanche : la vigile du 24 juin est omise (T5, `X-X`, aucun fichier latin) ; le jour du
  // temporal `Pent02-0` a un remplacement de 1960 (`Pent02-0r`).
  const input = (substitutions: readonly (readonly [string, string])[]) => ({
    headers: [
      ...officeHeaders('Tempora/Pent02-0', 'Dominica II;;Semiduplex;;5'),
      ...officeHeaders('Tempora/Pent02-0r', 'Dominica II;;Semiduplex;;5'),
      ...officeHeaders('Sancti/06-23', 'In Vigilia;;Simplex;;1.5'),
    ],
    fixedEntries: [{ monthDay: '06-23', file: 'Sancti/06-23' }],
    temporalSubstitutions: substitutions,
  });

  it('remplacement du temporal, sanctoral sans fichier latin : bloc non examiné, aucun retrait noté', () => {
    const day = computeTestDay('2030-06-23', input([['Tempora/Pent02-0', 'Tempora/Pent02-0r']]));
    expect(day.day.candidates.sanctoral.file).toBe('Sancti/X-X');
    expect(listRuleIds(day)).not.toContain('occurrence.c5-sanctoral-on-sunday');
    expect(day.day.occurrence.state.sanctoral.file).toBeNull();
    expect(winnerOf(day)).toBe('Tempora/Pent02-0r');
  });

  // 2026-04-02, jeudi saint : `Quad6-4` a un remplacement de 1960 (`Quad6-4r`, 7). Jour d'octave fictif
  // (« in … octava ») ôté en Carême (l. 253-267), puis une commémoraison sans fichier latin, puis une
  // autre avec. La garde lit le fichier d'avant l'octave ôtée (l. 239, `checklatinfile(\$sfile)` avant
  // le bloc) : aucun jour de 2020-2050 n'a ce cas (relecture de P10, second tour).
  const lent = (files: readonly string[]) => ({
    headers: [
      ...officeHeaders('Tempora/Quad6-4', 'Feria V;;Feria privilegiata;;7'),
      ...officeHeaders('Tempora/Quad6-4r', 'Feria V;;Feria privilegiata;;7'),
      ...officeHeaders('Sancti/04-02oct', 'Dies II in Octava;;Semiduplex;;2'),
      ...officeHeaders('Sancti/04-02', 'Titulus;;Simplex;;1.1'),
    ],
    fixedEntries: files.map((file) => ({ monthDay: '04-02', file })),
    temporalSubstitutions: [['Tempora/Quad6-4', 'Tempora/Quad6-4r']] as const,
  });

  it('Carême : octave latine ôtée, la suivante sans fichier latin : bloc examiné, c1 ôte tout', () => {
    const day = computeTestDay('2026-04-02', lent(['Sancti/04-02oct', 'Sancti/04-02x', 'Sancti/04-02']));
    expect(day.day.candidates.sanctoral).toMatchObject({
      file: 'Sancti/04-02x',
      office: null,
      lentOctaveRemoved: 'Sancti/04-02oct',
      commemorations: ['Sancti/04-02'],
    });
    expect(listRuleIds(day)).toContain('occurrence.c1-sanctoral-under-major-temporal');
    expect(day.day.occurrence.state.commemorations).toEqual([]);
    expect(winnerOf(day)).toBe('Tempora/Quad6-4r');
  });

  it('Carême, sans octave ôtée : le premier fichier sans latin ferme le bloc, la commémoraison reste', () => {
    const day = computeTestDay('2026-04-02', lent(['Sancti/04-02x', 'Sancti/04-02']));
    expect(day.day.candidates.sanctoral.lentOctaveRemoved).toBeNull();
    expect(listRuleIds(day)).not.toContain('occurrence.c1-sanctoral-under-major-temporal');
    expect(day.day.occurrence.state.sanctoral.file).toBeNull();
    expect(day.day.occurrence.state.commemorations).toEqual(['Sancti/04-02']);
    expect(winnerOf(day)).toBe('Tempora/Quad6-4r');
  });

  it('sans remplacement : bloc examiné, c5 ôte le fichier X-X', () => {
    const day = computeTestDay('2030-06-23', input([]));
    expect(listRuleIds(day)).toContain('occurrence.c5-sanctoral-on-sunday');
    expect(winnerOf(day)).toBe('Tempora/Pent02-0');
  });
});

describe('abaissements', () => {
  const advent = { file: 'Tempora/Adv1-2', rank: 'Feria III;;Feria major;;2.1' };

  it('Avent : fête de 6.5 ramenée à 6.01 ; 6 gardé ; règle « Patronus » et vigile de Noël (12-24) exclues', () => {
    const lowered = computePair('2026-12-01', advent, saint(6.5, 'Sancti/12-01'));
    expect(lowered.day.occurrence.state.sanctoral.value).toBe(6.01);
    expect(lowered.day.precedence.rank).toBe(6.01);
    expect(
      computePair('2026-12-01', advent, saint(6, 'Sancti/12-01')).day.occurrence.state.sanctoral.value,
    ).toBe(6);
    const patron = computePair('2026-12-01', advent, { ...saint(6.5, 'Sancti/12-01'), rule: 'Patronus' });
    expect(patron.day.occurrence.state.sanctoral.value).toBe(6.5);
    // 2026-12-24, jeudi de la IVe semaine de l'Avent : la vigile de Noël (12-24) n'est pas abaissée.
    const christmasEveFeria = { file: 'Tempora/Adv4-4', rank: 'Feria V;;Feria major;;2.1' };
    const christmasEve = computePair('2026-12-24', christmasEveFeria, saint(6.5, 'Sancti/12-24'));
    expect(christmasEve.day.occurrence.state.sanctoral.value).toBe(6.5);
    expect(listRuleIds(christmasEve)).not.toContain('occurrence.advent-lent-lowering');
    const otherDay = computePair('2026-12-24', christmasEveFeria, saint(6.5, 'Sancti/12-23'));
    expect(otherDay.day.occurrence.state.sanctoral.value).toBe(6.01);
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
