// Mémoires de Laudes, branches sans cas en 2020-2050 ou que la comparaison ne voit pas seule (lot P11 ;
// relecture) : clés triées en chaînes, clé d'un dimanche, vigile de 1960 (clé 8500 + indice), règle
// « no Sancti commemoratio », jours de Ire classe, limite d'une férie de rang 4, férie mineure refusée.
// Titres et sections de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { listRuleIds, officeHeaders } from '../support/liturgical-day.ts';

const FERIA = officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1');
const THIRD_CLASS = 'Festum fictum;;Duplex;;3;;vide C4';

function entries(monthDay: string, ...files: string[]) {
  return files.map((file) => ({ monthDay, file }));
}

function section(domain: 'horas' | 'missa', file: string, name: string, text: string): TestHeader {
  return { domain, file, section: name, text };
}

describe('clés et ordre (or l. 483-501, 598, 607)', () => {
  it('tri en chaînes : « 10001 » avant « 3002 » avant « 7003 » ; un dimanche commémoré compte 7000', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;0'),
        ...commemoratedHeaders('Sancti/07-07b', 'Dominica ficta;;Simplex;;1.1'),
        ...commemoratedHeaders('Sancti/07-07c', THIRD_CLASS),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a', 'Sancti/07-07b', 'Sancti/07-07c'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.said).toEqual(['Sancti/07-07a', 'Sancti/07-07b', 'Sancti/07-07c']);
  });
});

describe('vigile de 1960 à Laudes (or l. 579-589 ; vigilia_commemoratio, l. 833-889)', () => {
  /** Saint de IIIe classe et mémoire simple qui a une [Oratio Vigilia], un jour donné. */
  function vigilInput(monthDay: string, temporal: string) {
    const [saint, memory] = [`Sancti/${monthDay}`, `Sancti/${monthDay}a`];
    return {
      headers: [
        ...officeHeaders(temporal, 'Feria;;Feria;;1'),
        ...commemoratedHeaders(saint, THIRD_CLASS),
        ...commemoratedHeaders(memory, 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
        section('horas', memory, 'Oratio Vigilia', 'Oratio'),
      ],
      fixedEntries: entries(monthDay, saint, memory),
    };
  }

  it('14 août : la vigile suit l’office (clé 8502), et passe avant lui (8902)', () => {
    const day = computeTestCommemorations('2026-08-14', vigilInput('08-14', 'Tempora/Pent11-5'));
    expect(day.said).toEqual(['Sancti/08-14a#Vigilia', 'Sancti/08-14a']);
  });

  it('13 août : pas une des quatre vigiles de 1960, pas de vigile', () => {
    const day = computeTestCommemorations('2026-08-13', vigilInput('08-13', 'Tempora/Pent11-4'));
    expect(day.said).toEqual(['Sancti/08-13a']);
  });
});

describe('règles du jour', () => {
  function ruleInput(rule: string) {
    return {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS, rule),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
  }

  it('« no Sancti commemoratio » refuse un fichier du sanctoral à Laudes (or l. 661-667), pas à la messe', () => {
    const input = ruleInput('no Sancti commemoratio');
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input, { domain: 'missa' }).said).toEqual([
      'Sancti/07-07a',
    ]);
  });

  it('« no Tempora commemoratio » laisse le sanctoral', () => {
    expect(computeTestCommemorations('2026-07-07', ruleInput('no Tempora commemoratio')).said).toEqual([
      'Sancti/07-07a',
    ]);
  });
});

describe('jours de Ire classe (or l. 259-272)', () => {
  it('gagnant de rang 7 : aucune mémoire', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex I classis;;7;;vide C4'),
        ...commemoratedHeaders('Sancti/07-07a', THIRD_CLASS),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.day.precedence.commemorations).toEqual(['Sancti/07-07a']);
    expect(day.said).toEqual([]);
  });

  it('gagnant de rang 6 : son texte inclus n’est pas dit (hors Pasc0, Pasc7, Pent01)', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex I classis;;6;;vide C4'),
        section('horas', 'Sancti/07-07', 'Commemoratio', '!Commemoratio S. Ficti\nAnt.\n_\nV.\n'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07'),
    };
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual([]);
  });
});

describe('limite de 1960 (or l. 591-601)', () => {
  it('férie de rang 4 gagnante : une seule mémoire', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;4'),
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.day.precedence.winnerFile).toBe('Tempora/Pent06-2');
    expect(day.said).toEqual(['Sancti/07-07']);
    expect(listRuleIds(day)).toContain('commemorations.second-class-limit');
  });
});

describe('getcommemoratio (or l. 677-693 ; pr l. 519-521)', () => {
  it('férie de rang 2 commémorée : refusée à Laudes, dite à la messe', () => {
    const input = {
      headers: [
        ...commemoratedHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria;;2'),
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07'),
    };
    const laudes = computeTestCommemorations('2026-07-07', input);
    expect(laudes.day.precedence.commemorations).toEqual(['Tempora/Pent06-2']);
    expect(laudes.said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input, { domain: 'missa' }).said).toEqual([
      'Tempora/Pent06-2',
    ]);
  });
});
