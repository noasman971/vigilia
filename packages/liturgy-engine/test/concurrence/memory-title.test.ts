// Texte de la mémoire chez Divinum Officium (`$dayname[2]`, lot L6 ; `hc` l. 534-634, 670-770) : mots de limite,
// transfert, mémoire écrite dans l'office du saint. Une condition des textes le lit. Titres de remplissage.
import { describe, expect, it } from 'vitest';
import type { OfficeHour } from '../../src/office/office-types.ts';
import type { TestCalendarInput, TestHeader } from '../support/calendar-data.ts';
import { computeTestHour, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const titleOf = (date: string, input: TestCalendarInput, hour: OfficeHour = 'lauds') =>
  computeTestHour(date, hour, input).commemorationTitle;

/** Un office du temps et des saints, un seul jour. */
function dayWith(
  temporal: readonly [string, string, string?],
  ...saints: readonly (readonly [string, string])[]
): TestCalendarInput {
  return {
    headers: [...officeHeaders(...temporal), ...saints.flatMap(([file, rank]) => officeHeaders(file, rank))],
    fixedEntries: saintsOf(...saints.map(([file]) => file)),
  };
}

describe('le saint gagne', () => {
  const SAINT = ['Sancti/07-08', 'S. Ficti;;Duplex;;5'] as const;
  const FERIA = ['Tempora/Pent06-3', 'Feria quarta;;Feria;;1'] as const;

  it('une férie ordinaire ne laisse rien ; un dimanche ou une férie privilégiée, son titre', () => {
    expect(titleOf('2026-07-08', dayWith(FERIA, SAINT))).toBe('');
    const lent = dayWith(
      ['Tempora/Quad2-5', 'Feria sexta;;Feria major;;2.1'],
      ['Sancti/03-06', 'S. Ficti;;Duplex;;5'],
    );
    expect(titleOf('2026-03-06', lent)).toBe('Commemoratio: Feria sexta');
  });

  it('Rogations : à Laudes et à Matines ; Quatre-Temps de septembre : à Laudes seulement', () => {
    // Lundi 11 mai 2026, puis mercredi 16 septembre 2026.
    const rogation = dayWith(
      ['Tempora/Pasc5-1', 'Feria II in Rogationibus;;Feria major;;2.1'],
      ['Sancti/05-11', 'S. Ficti;;Duplex;;5'],
    );
    expect(titleOf('2026-05-11', rogation)).toBe(
      'Commemoratio ad Laudes & Matutinum: Feria II in Rogationibus',
    );
    const ember = dayWith(
      ['Tempora/Pent16-3', 'Feria Quattuor Temporum Septembris;;Feria major;;4.9'],
      ['Sancti/09-16', 'S. Ficti;;Duplex;;5'],
    );
    expect(titleOf('2026-09-16', ember)).toContain('Commemoratio ad Laudes tantum: Feria Quattuor');
  });

  it('second saint du calendrier : à Laudes seulement sous le rang 6', () => {
    const second = (rank: number) =>
      dayWith(FERIA, SAINT, ['Sancti/07-08cc', `S. Alterius;;Simplex;;${rank}`]);
    expect(titleOf('2026-07-08', second(1.1))).toBe('Commemoratio ad Laudes tantum: S. Alterius');
    // Le rang 6 passe premier au calendrier de DO seulement par l'ordre des fichiers : ici, le saint reste gagnant.
    expect(titleOf('2026-07-08', second(6))).toBe('Commemoratio: S. Alterius');
  });

  it('mémoire écrite dans son office : [Commemoratio 2], puis [Commemoratio], ou le fichier qu’il cite', () => {
    const section = (name: string, text: string, file = 'Sancti/07-08'): TestHeader => ({
      domain: 'horas',
      file,
      section: name,
      text,
    });
    const withSections = (...headers: TestHeader[]) => {
      const base = dayWith(FERIA, SAINT);
      return { ...base, headers: [...(base.headers ?? []), ...headers] };
    };
    const own = section('Commemoratio', '!Commemoratio S. Alterius\n@Commune/C4:Oratio');
    expect(titleOf('2026-07-08', withSections(own))).toBe('Commemoratio ad Laudes tantum: S. Alterius');
    const second = section('Commemoratio 2', '!Commemoratio S. Tertii\n');
    expect(titleOf('2026-07-08', withSections(own, second))).toBe('Commemoratio ad Laudes tantum: S. Tertii');
    const cited = withSections(
      section('Commemoratio', '@Sancti/07-08o:Oratio'),
      section('Officium', 'S. Quarti', 'Sancti/07-08o'),
    );
    expect(titleOf('2026-07-08', cited)).toBe('Commemoratio ad Laudes tantum: S. Quarti');
    expect(titleOf('2026-07-08', withSections(section('Commemoratio', 'Alia linea')))).toBe('');
  });
});

describe('le temporal gagne', () => {
  const SUNDAY = (rank: string, rule?: string) =>
    ['Tempora/Pent07-0', `Dominica VII;;Duplex;;${rank}`, rule] as const;
  const onSunday = (rank: string, saint: string, rule?: string) =>
    titleOf('2026-07-12', dayWith(SUNDAY(rank, rule), ['Sancti/07-12', saint]));

  it('saint omis, admis, ou refusé par la règle', () => {
    expect(onSunday('5', 'S. Ficti;;Duplex;;3')).toBe('');
    expect(onSunday('5.6', 'S. Ficti;;Duplex;;5')).toBe('Commemoratio: S. Ficti');
    expect(onSunday('5.6', 'S. Ficti;;Duplex;;5', 'No commemoratio')).toBe('');
  });

  it('« à Laudes seulement » garde l’espace double de DO', () => {
    const lent = dayWith(
      ['Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9'],
      ['Sancti/03-06', 'S. Ficti;;Duplex;;3'],
    );
    for (const hour of ['lauds', 'terce'] as const) {
      expect(titleOf('2026-03-06', lent, hour)).toBe('Commemoratio  ad Laudes tantum: S. Ficti');
    }
  });

  it('titre « In Commemoratione … » : sans le mot « Commemoratio »', () => {
    const lent = dayWith(
      ['Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9'],
      ['Sancti/03-06', 'In Commemoratione S. Ficti;;Duplex;;3'],
    );
    // Sans deux-points, la limite n'a pas de place : DO ne l'écrit pas.
    expect(titleOf('2026-03-06', lent)).toBe(' In Commemoratione S. Ficti');
  });

  it('vigile en Avent ou en Carême : à la messe seulement ; ailleurs, à Laudes', () => {
    const vigilOn = (date: string, temporal: readonly [string, string], title = 'In Vigilia ficta') =>
      titleOf(date, dayWith(temporal, [`Sancti/${date.slice(5)}`, `${title};;Simplex;;1.5`]));
    const lent = ['Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9'] as const;
    expect(vigilOn('2026-03-06', lent)).toBe('Commemoratio  ad Missam tantum: In Vigilia ficta');
    expect(vigilOn('2026-03-06', lent, 'In Vigilia Epiphaniæ')).toBe(
      'Commemoratio  ad Laudes tantum: In Vigilia Epiphaniæ',
    );
    const advent = ['Tempora/Adv2-3', 'Feria quarta;;Feria major;;2.1'] as const;
    expect(vigilOn('2026-12-09', advent)).toBe('Commemoratio  ad Missam tantum: In Vigilia ficta');
    // Mercredi et jeudi des Cendres (18 et 19 février 2026) : la limite commence le jeudi.
    const ashWeek = (day: number) => [`Tempora/Quadp3-${day}`, 'Feria;;Feria major;;4.9'] as const;
    expect(vigilOn('2026-02-18', ashWeek(3))).toBe('Commemoratio  ad Laudes tantum: In Vigilia ficta');
    expect(vigilOn('2026-02-19', ashWeek(4))).toBe('Commemoratio  ad Missam tantum: In Vigilia ficta');
    const ember = ['Tempora/Pent16-3', 'Feria Quattuor Temporum Septembris;;Feria major;;4.9'] as const;
    expect(vigilOn('2026-09-16', ember)).toBe('Commemoratio  ad Missam tantum: In Vigilia ficta');
  });

  it('un jour de janvier n’est pas annoncé', () => {
    expect(onSunday('5.6', 'Die ficta Januarii;;Duplex;;5')).toBe('');
  });

  it('rang inférieur à 2 sous un rang 5, hors des saints : une limite vide, avec son espace', () => {
    const headers = [
      ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria major;;5'),
      ...officeHeaders('Commune/C4', 'S. Ficti;;Simplex;;1.5'),
    ];
    const first = { headers, fixedEntries: [{ monthDay: '07-08', file: 'Commune/C4' }] };
    expect(titleOf('2026-07-08', first)).toBe('Commemoratio : S. Ficti');
    const second = {
      headers: [...headers, ...officeHeaders('Sancti/07-08', 'S. Alterius;;Simplex;;0')],
      fixedEntries: ['Sancti/07-08', 'Commune/C4'].map((file) => ({ monthDay: '07-08', file })),
    };
    expect(titleOf('2026-07-08', second)).toBe('Commemoratio : S. Ficti');
  });

  it('second du calendrier, sans premier : son titre, avec sa limite', () => {
    const base = dayWith(['Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9']);
    const alone = {
      headers: [
        ...(base.headers ?? []),
        ...officeHeaders('Sancti/03-06', 'S. Ficti;;Duplex;;0'),
        ...officeHeaders('Sancti/03-06cc', 'S. Alterius;;Simplex;;1.1'),
      ],
      fixedEntries: saintsOf('Sancti/03-06', 'Sancti/03-06cc'),
    };
    expect(titleOf('2026-03-06', alone)).toBe('Commemoratio  ad Laudes tantum: S. Alterius');
  });
});
