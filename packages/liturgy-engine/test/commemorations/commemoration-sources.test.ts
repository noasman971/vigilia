// getcommemoratio de l'office (or l. 651-829) et de la messe (pr l. 511-565) : branches sans cas en
// 2020-2050, que la comparaison ne voit donc pas (relecture de P11, second tour) : antienne d'un dimanche
// après l'Épiphanie et des 21 et 23 décembre, Comex=, commun pascal, rang 1.15, jour dans une octave sous
// un saint de IIe classe, oraison du dimanche Epi1-0a, oraison du pape, sections de la semaine du mois
// (Quatre-Temps de septembre). Titres et sections de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

const FERIA = officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1');
const THIRD_CLASS = 'Festum fictum;;Duplex;;3;;vide C4';
const SECOND_CLASS = 'Festum fictum;;Duplex II classis;;5.1;;vide C4';
const FIRST_CLASS = 'Festum fictum;;Duplex I classis;;6;;vide C4';
const MISSA = { domain: 'missa' } as const;

function entries(monthDay: string, ...files: string[]) {
  return files.map((file) => ({ monthDay, file }));
}

function section(domain: 'horas' | 'missa', file: string, name: string, text: string): TestHeader {
  return { domain, file, section: name, text };
}

/** Sections seules d'un fichier, dans les deux domaines (sans [Rank]). */
function sections(file: string, ...names: string[]): TestHeader[] {
  return (['horas', 'missa'] as const).flatMap((domain) =>
    names.map((name) => section(domain, file, name, name)),
  );
}

describe('antienne (or l. 763-796)', () => {
  it('dimanche après l’Épiphanie sans [Ant 2] : commémoré (antienne de la férie, Epi2-0 à Epi6-0)', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi3-0', 'Dominica III post Epiphaniam;;Semiduplex;;5'),
        ...sections('Tempora/Epi3-0', 'Oratio'),
        ...commemoratedHeaders('Sancti/01-25', FIRST_CLASS),
      ],
      fixedEntries: entries('01-25', 'Sancti/01-25'),
    };
    const day = computeTestCommemorations('2026-01-25', input);
    expect(day.day.precedence.commemorations).toEqual(['Tempora/Epi3-0']);
    expect(day.said).toEqual(['Tempora/Epi3-0']);
  });

  it('férie du temporal sans [Ant 2] : commémorée le 23 décembre, pas le 22', () => {
    const input = (date: string, temporal: string) => ({
      headers: [
        ...officeHeaders(temporal, 'Feria ficta;;Feria major;;4.9'),
        ...sections(temporal, 'Oratio'),
        ...commemoratedHeaders(`Sancti/${date}`, FIRST_CLASS),
      ],
      fixedEntries: entries(date, `Sancti/${date}`),
    });
    const december23 = computeTestCommemorations('2026-12-23', input('12-23', 'Tempora/Adv4-3'));
    expect(december23.day.precedence.commemorations).toEqual(['Tempora/Adv4-3']);
    expect(december23.said).toEqual(['Tempora/Adv4-3']);
    const december22 = computeTestCommemorations('2026-12-22', input('12-22', 'Tempora/Adv4-2'));
    expect(december22.day.precedence.commemorations).toEqual(['Tempora/Adv4-2']);
    expect(december22.said).toEqual([]);
  });
});

describe('commun (or l. 696-721 ; pr l. 523-528)', () => {
  it('Comex= : le commun nommé remplace celui du rang si le gagnant est de rang inférieur à 5', () => {
    const input = (rule?: string, winnerRank = THIRD_CLASS) => ({
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', winnerRank),
        ...officeHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1;;vide C4', rule),
        ...sections('Sancti/07-07a', 'Oratio'),
        ...sections('Commune/C2', 'Ant 2'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    });
    expect(computeTestCommemorations('2026-07-07', input('Comex=C2;')).said).toEqual(['Sancti/07-07a']);
    expect(computeTestCommemorations('2026-07-07', input()).said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input('Comex=C2;', SECOND_CLASS)).said).toEqual([]);
  });

  it('temps pascal : commun C2p (office et messe) ; hors du temps pascal, C2', () => {
    const input = (monthDay: string, temporal: string) => ({
      headers: [
        ...officeHeaders(temporal, 'Feria;;Feria;;1'),
        ...commemoratedHeaders(`Sancti/${monthDay}`, THIRD_CLASS),
        ...officeHeaders(`Sancti/${monthDay}a`, 'Commemoratio ficta;;Simplex;;1.1;;vide C2'),
        ...sections('Commune/C2p', 'Oratio', 'Ant 2'),
      ],
      fixedEntries: entries(monthDay, `Sancti/${monthDay}`, `Sancti/${monthDay}a`),
    });
    const april = input('04-14', 'Tempora/Pasc1-2');
    expect(computeTestCommemorations('2026-04-14', april).said).toEqual(['Sancti/04-14a']);
    expect(computeTestCommemorations('2026-04-14', april, MISSA).said).toEqual(['Sancti/04-14a']);
    const july = input('07-07', 'Tempora/Pent06-2');
    expect(computeTestCommemorations('2026-07-07', july).said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', july, MISSA).said).toEqual([]);
  });
});

describe('offices refusés à Laudes (or l. 678-694)', () => {
  it('« Feria » de rang 1.15 : pas refusée ; de rang 1.1 : refusée', () => {
    const input = (rank: string) => ({
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', `Commemoratio ficta;;Feria;;${rank};;vide C2`),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    });
    expect(computeTestCommemorations('2026-07-07', input('1.15')).said).toEqual(['Sancti/07-07a']);
    expect(computeTestCommemorations('2026-07-07', input('1.1')).said).toEqual([]);
  });

  it('jour dans une octave : refusé sous un saint de IIe classe, dit sous un saint de IIIe classe', () => {
    const input = (winnerRank: string) => ({
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', winnerRank),
        ...commemoratedHeaders('Sancti/07-07a', 'Dies infra Octavam ficti;;Semiduplex;;1.5;;vide C2'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    });
    const second = computeTestCommemorations('2026-07-07', input(SECOND_CLASS));
    expect(second.day.precedence.commemorations).toEqual(['Sancti/07-07a']);
    expect(second.said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input(THIRD_CLASS)).said).toEqual(['Sancti/07-07a']);
  });
});

describe('oraison (or l. 727-750 ; pr l. 533-559)', () => {
  it('« Oratio Dominica » d’une férie de la semaine Epi1 : oraison de Epi1-0a, pas de Epi1-0', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi1-2', 'Feria ficta;;Semiduplex;;2.2', 'Oratio Dominica'),
        section('horas', 'Tempora/Epi1-2', 'Ant 2', 'Antiphona'),
        ...sections('Tempora/Epi1-0a', 'Oratio'),
        ...commemoratedHeaders('Sancti/01-13', SECOND_CLASS),
      ],
      fixedEntries: entries('01-13', 'Sancti/01-13'),
    };
    const laudes = computeTestCommemorations('2026-01-13', input);
    expect(laudes.day.precedence.commemorations).toEqual(['Tempora/Epi1-2']);
    expect(laudes.said).toEqual(['Tempora/Epi1-2']);
    expect(computeTestCommemorations('2026-01-13', input, MISSA).said).toEqual(['Tempora/Epi1-2']);
  });

  it('oraison du pape (OPapaC=) : l’office est commémoré sans [Oratio] (office et messe)', () => {
    const input = (rule?: string) => ({
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...officeHeaders('Sancti/07-07a', 'Commemoratio ficta;;Simplex;;1.1', rule),
        section('horas', 'Sancti/07-07a', 'Ant 2', 'Antiphona'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    });
    const papal = input('OPapaC=Ficti;');
    expect(computeTestCommemorations('2026-07-07', papal).said).toEqual(['Sancti/07-07a']);
    expect(computeTestCommemorations('2026-07-07', papal, MISSA).said).toEqual(['Sancti/07-07a']);
    expect(computeTestCommemorations('2026-07-07', input()).said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input(), MISSA).said).toEqual([]);
  });
});

describe('semaine du mois (officestring, SS l. 911-915)', () => {
  it('Quatre-Temps de septembre commémoré : oraison et antienne lues dans Tempora/093-3 seulement', () => {
    const input = {
      comment: { Hebdomadae: 'I.\nII.\nIII.\nIV.\nV.', Menses: 'Augusti\nSeptembris\nOctobris\nNovembris' },
      headers: [
        ...officeHeaders('Tempora/Pent17-3', 'Feria IV;;Feria;;1'),
        ...officeHeaders('Tempora/093-3', 'Feria IV Quattuor Temporum;;Feria major;;2.1'),
        ...sections('Tempora/093-3', 'Oratio', 'Ant 2'),
        ...commemoratedHeaders('Sancti/09-23', SECOND_CLASS),
      ],
      fixedEntries: entries('09-23', 'Sancti/09-23'),
    };
    const laudes = computeTestCommemorations('2026-09-23', input);
    expect(laudes.day.precedence.commemorations).toEqual(['Tempora/Pent17-3']);
    expect(laudes.said).toEqual(['Tempora/Pent17-3']);
    expect(computeTestCommemorations('2026-09-23', input, MISSA).said).toEqual(['Tempora/Pent17-3']);
  });
});
