// Point de décision rogationsGreaterLitanies (lecture provisoire `privileged` ; CR n. 80, 81, 108f, 111) :
// jour des grandes litanies, à la messe. Option do : la mémoire seulement si la messe de S. Marc
// l'inclut ([Commemoratio Oratio] du gagnant) ; option privileged : mémoire privilégiée chaque fois,
// seule aux jours de IIe classe, en tête ailleurs (ordre supposé). Huit jours de désaccord en 2020-2050
// (registre, disagreesOn), dont trois dimanches de IIe classe où S. Marc est commémoré (2021, 2027,
// 2032 ; relecture de P11). Saints fictifs et section de remplissage (instantané de test).
import { describe, expect, it } from 'vitest';
import { findGreaterLitaniesDate } from '../../src/commemorations/greater-litanies.ts';
import { formatCivilDate } from '../../src/dates/civil-date.ts';
import type { TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const LITANIES: TestHeader = {
  domain: 'missa',
  file: 'Sancti/04-25',
  section: 'Commemoratio Oratio',
  text: '!Commemoratio\nOratio',
};

function createInput(rank: string, hasLitanies: boolean) {
  return {
    headers: [
      ...officeHeaders('Tempora/Pasc2-6', 'Sabbato;;Feria;;1'),
      ...commemoratedHeaders('Sancti/04-25', rank),
      ...(hasLitanies ? [LITANIES] : []),
    ],
    fixedEntries: [{ monthDay: '04-25', file: 'Sancti/04-25' }],
  };
}

describe('rogationsGreaterLitanies', () => {
  it('le 25 avril ; le mardi de Pâques si Pâques tombe le 24 ou le 25 avril', () => {
    expect(formatCivilDate(findGreaterLitaniesDate(2026))).toBe('2026-04-25');
    expect(formatCivilDate(findGreaterLitaniesDate(2038))).toBe('2038-04-27');
    expect(formatCivilDate(findGreaterLitaniesDate(2011))).toBe('2011-04-26');
  });

  it('messe du saint qui inclut la mémoire : les deux options la disent', () => {
    const day = computeTestCommemorations('2026-04-25', createInput('Festum;;Duplex II classis;;5.1', true), {
      domain: 'missa',
    });
    expect(day.said).toEqual(['litaniae-majores']);
    expect(describeDayDecision(day, 'rogationsGreaterLitanies')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'litaniae-majores', privileged: 'litaniae-majores' },
        optionsDisagree: false,
      },
    ]);
  });

  it('messe sans la mémoire, option do : rien ; réglage courant (privileged) : la mémoire', () => {
    const input = createInput('Festum;;Duplex;;3', false);
    const fidelity = computeTestCommemorations('2026-04-25', input, { domain: 'missa' });
    expect(fidelity.said).toEqual([]);
    expect(describeDayDecision(fidelity, 'rogationsGreaterLitanies')).toEqual([
      { option: 'do', outcomes: { do: 'aucune', privileged: 'litaniae-majores' }, optionsDisagree: true },
    ]);
    const current = computeTestCommemorations('2026-04-25', input, { domain: 'missa', policy: 'current' });
    expect(current.said).toEqual(['litaniae-majores']);
  });

  it('dimanche de IIe classe (2021-04-25), saint commémoré sans la mémoire : do le saint, current les litanies seules', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pasc3-0', 'Dominica III;;Semiduplex;;5'),
        ...commemoratedHeaders('Sancti/04-25', 'Festum fictum;;Duplex II classis;;5;;vide C1'),
      ],
      fixedEntries: [{ monthDay: '04-25', file: 'Sancti/04-25' }],
    };
    const fidelity = computeTestCommemorations('2021-04-25', input, { domain: 'missa' });
    expect(fidelity.day.precedence.winnerFile).toBe('Tempora/Pasc3-0');
    expect(fidelity.said).toEqual(['Sancti/04-25']);
    expect(describeDayDecision(fidelity, 'rogationsGreaterLitanies')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'Sancti/04-25', privileged: 'litaniae-majores' },
        optionsDisagree: true,
      },
    ]);
    const current = computeTestCommemorations('2021-04-25', input, { domain: 'missa', policy: 'current' });
    expect(current.said).toEqual(['litaniae-majores']);
  });

  it('jour de IIIe classe, deux mémoires : current met les litanies en tête et en garde deux (ordre supposé)', () => {
    const input = {
      headers: [
        ...createInput('Festum;;Duplex;;3', false).headers,
        ...commemoratedHeaders('Sancti/04-25a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
        ...commemoratedHeaders('Sancti/04-25b', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
      ],
      fixedEntries: ['Sancti/04-25', 'Sancti/04-25a', 'Sancti/04-25b'].map((file) => ({
        monthDay: '04-25',
        file,
      })),
    };
    const fidelity = computeTestCommemorations('2026-04-25', input, { domain: 'missa' });
    expect(fidelity.said).toEqual(['Sancti/04-25a', 'Sancti/04-25b']);
    const current = computeTestCommemorations('2026-04-25', input, { domain: 'missa', policy: 'current' });
    expect(current.said).toEqual(['litaniae-majores', 'Sancti/04-25a']);
  });

  it('Laudes et autre jour : non consultée', () => {
    const input = createInput('Festum;;Duplex;;3', false);
    expect(
      describeDayDecision(computeTestCommemorations('2026-04-25', input), 'rogationsGreaterLitanies'),
    ).toEqual([]);
    const other = { ...input, fixedEntries: [{ monthDay: '04-24', file: 'Sancti/04-25' }] };
    const day = computeTestCommemorations('2026-04-24', other, { domain: 'missa' });
    expect(describeDayDecision(day, 'rogationsGreaterLitanies')).toEqual([]);
  });
});
