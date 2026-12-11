// Mémoires de Laudes et de la messe sur un instantané de test (lot P11) : texte inclus dans le gagnant,
// limite de 1960 à une mémoire, filtre climit1960 sous le temporal, règle « omit commemoratio »,
// formulaire de la messe n (`…m2`). Titres et sections de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { listRuleIds, officeHeaders } from '../support/liturgical-day.ts';

const FERIA = officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1');

function entries(...files: string[]) {
  return files.map((file) => ({ monthDay: '07-07', file }));
}

function section(domain: 'horas' | 'missa', file: string, name: string, text: string): TestHeader {
  return { domain, file, section: name, text };
}

describe('mémoires de Laudes', () => {
  it('texte inclus dans le gagnant : une pièce par titre, identifiant #Commemoratio', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
        section('horas', 'Sancti/07-07', 'Commemoratio', '!Commemoratio S. Ficti\nAnt.\n_\nV.\n'),
      ],
      fixedEntries: entries('Sancti/07-07'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.said).toEqual(['Sancti/07-07#Commemoratio']);
    expect(listRuleIds(day)).toContain('commemorations.lauds-list');
  });

  it('IIe classe : une seule mémoire, la première par clé', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex II classis;;5.1;;vide C4'),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
        ...commemoratedHeaders('Sancti/07-07b', 'Commemoratio ficta;;Duplex;;3;;vide C2'),
      ],
      fixedEntries: entries('Sancti/07-07', 'Sancti/07-07a', 'Sancti/07-07b'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.said).toEqual(['Sancti/07-07b']);
    expect(listRuleIds(day)).toContain('commemorations.second-class-limit');
  });

  it('temporal gagnant : une mémoire de rang 1 omise par climit1960', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;4.9'),
        ...commemoratedHeaders('Sancti/07-07', 'Commemoratio ficta;;Simplex;;1;;vide C2'),
      ],
      fixedEntries: entries('Sancti/07-07'),
    };
    const day = computeTestCommemorations('2026-07-07', input);
    expect(day.said).toEqual([]);
    expect(listRuleIds(day)).toContain('commemorations.climit1960');
  });

  it('règle « omit commemoratio » du gagnant : aucune', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders(
          'Sancti/07-07',
          'Festum fictum;;Duplex;;3;;vide C4',
          'omit ad Laudes commemoratio',
        ),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
      ],
      fixedEntries: entries('Sancti/07-07', 'Sancti/07-07a'),
    };
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual([]);
  });
});

describe('mémoires de la messe', () => {
  it('messe 2 : le formulaire …m2 du gagnant inclut sa mémoire ; messe 1 sans', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
        section('missa', 'Sancti/07-07m2', 'Rank', 'Festum fictum;;Duplex;;3;;vide C4'),
        section('missa', 'Sancti/07-07m2', 'Commemoratio Oratio', '!Commemoratio S. Ficti\nOratio'),
      ],
      fixedEntries: entries('Sancti/07-07'),
    };
    expect(computeTestCommemorations('2026-07-07', input, { domain: 'missa' }, 1).said).toEqual([]);
    const second = computeTestCommemorations('2026-07-07', input, { domain: 'missa' }, 2);
    expect(second.said).toEqual(['Sancti/07-07#Commemoratio']);
    expect(listRuleIds(second)).toContain('commemorations.mass-list');
  });

  it('mémoire de la liste : son oraison suffit (pas d’antienne à la messe)', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
        ...officeHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1'),
        section('missa', 'Sancti/07-07a', 'Oratio', 'Oratio'),
      ],
      fixedEntries: entries('Sancti/07-07', 'Sancti/07-07a'),
    };
    expect(computeTestCommemorations('2026-07-07', input, { domain: 'missa' }).said).toEqual([
      'Sancti/07-07a',
    ]);
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual([]);
  });
});
