// Plan de la messe (lot P12) : nombre de messes, Gloria, Credo (port de DO), Communicantes, Hanc igitur,
// renvoi, messe « Full text », commun de la semaine de l'Épiphanie, règle de l'office du samedi. Tables de
// cas sur un instantané de test (titres de remplissage, aucun texte liturgique). Les points de décision
// ont leurs tests dans `test/rubric-decisions/`.
import { describe, expect, it } from 'vitest';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { listMassChoices } from '../../src/mass/mass-formularies.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { planTestMass, readFirstMass } from '../support/mass-plan.ts';

/** Jour à un seul candidat du temporal. */
const temporal = (file: string, rank: string, rule?: string) => ({
  headers: officeHeaders(file, rank, rule),
});

/** Jour à une fête du sanctoral (le temporal n'a pas d'en-tête). */
const sanctoral = (monthDay: string, rank: string, rule?: string) => ({
  headers: officeHeaders(`Sancti/${monthDay}`, rank, rule),
  fixedEntries: [{ monthDay, file: `Sancti/${monthDay}` }],
});

const FERIA = 'Feria;;Feria;;1';
const SUNDAY = 'Dominica;;Semiduplex Dominica minor;;5';
const FEAST = 'Festum fictum;;Duplex;;3';

describe('listMassChoices (setmissanumber)', () => {
  it.each([
    ['multiple3', ['1', '2', '3']],
    ['celebranda aut forma longior aut forma brevior', ['forma longior', 'forma brevior']],
    ['celebranda aut missa prima aut ', ['missa prima']],
    ['Gloria\nCredo', []],
  ])('« %s »', (rule, choices) => {
    expect(listMassChoices(parseRuleLines(rule))).toEqual(choices);
  });
});

describe('Gloria (gloriflag)', () => {
  it.each([
    ['dimanche après la Pentecôte', '2026-07-05', temporal('Tempora/Pent06-0', SUNDAY), true],
    ['férie après la Pentecôte', '2026-07-07', temporal('Tempora/Pent06-2', FERIA), false],
    ['férie de l’Avent', '2026-12-01', temporal('Tempora/Adv1-2', FERIA), false],
    ['férie du temps pascal', '2026-04-14', temporal('Tempora/Pasc1-2', FERIA), true],
    ['fête du sanctoral', '2026-07-07', sanctoral('07-07', FEAST), true],
    ['règle « no Gloria »', '2026-07-07', sanctoral('07-07', FEAST, 'no Gloria'), false],
    ['règle « Gloria » un jour de férie', '2026-07-07', temporal('Tempora/Pent06-2', FERIA, 'Gloria'), true],
    ['messe des défunts', '2026-07-07', sanctoral('07-07', 'Missa Defunctorum ficta;;Duplex;;3'), false],
  ])('%s', (_, date, input, said) => {
    expect(readFirstMass(planTestMass(date, input)).gloria).toBe(said);
  });
});

describe('Credo (port de DO)', () => {
  it.each([
    ['dimanche', '2026-07-05', temporal('Tempora/Pent06-0', SUNDAY), true],
    ['férie', '2026-07-07', temporal('Tempora/Pent06-2', FERIA), false],
    ['dimanche, règle « no Credo »', '2026-07-05', temporal('Tempora/Pent06-0', SUNDAY, 'no Credo'), false],
    ['fête de IIIe classe', '2026-07-07', sanctoral('07-07', FEAST), false],
    ['fête de IIIe classe, règle « Credo »', '2026-07-07', sanctoral('07-07', FEAST, 'Credo'), true],
    ['jour d’octave (rang « Octav… »)', '2026-12-29', sanctoral('12-29', 'In Octava ficta;;Duplex;;3'), true],
    ['règle « CredoDA »', '2026-07-05', temporal('Tempora/Pent06-0', SUNDAY, 'CredoDA'), false],
  ])('%s', (_, date, input, said) => {
    expect(readFirstMass(planTestMass(date, input)).credo).toBe(said);
  });
});

describe('Communicantes et Hanc igitur', () => {
  it.each([
    ['octave de Noël', '2026-12-29', sanctoral('12-29', FEAST), 'C-Nat1962', null],
    ['Épiphanie', '2026-01-06', sanctoral('01-06', FEAST), 'C-Epi1962', null],
    ['octave de Pâques', '2026-04-07', temporal('Tempora/Pasc0-2', FERIA), 'C-Pasc1962', 'H-Pent'],
    ['Ascension', '2026-05-14', temporal('Tempora/Pasc5-4', FERIA), 'C-Asc1962', null],
    ['octave de la Pentecôte', '2026-05-26', temporal('Tempora/Pasc7-2', FERIA), 'C-Pent1962', 'H-Pent'],
    ['autre jour', '2026-07-07', temporal('Tempora/Pent06-2', FERIA), 'C-common1962', null],
  ])('%s', (_, date, input, communicantes, hancIgitur) => {
    const mass = readFirstMass(planTestMass(date, input));
    expect([mass.communicantes, mass.hancIgitur]).toEqual([communicantes, hancIgitur]);
  });

  it('règle « Communicantes » : section du formulaire pour les deux, sinon aucune', () => {
    const input = temporal('Tempora/Pent06-2', FERIA, 'Communicantes');
    const withSection = {
      headers: [
        ...input.headers,
        { domain: 'missa' as const, file: 'Tempora/Pent06-2', section: 'Communicantes', text: 'Textus' },
      ],
    };
    const mass = readFirstMass(planTestMass('2026-07-07', withSection));
    expect([mass.communicantes, mass.hancIgitur]).toEqual(['winner:Communicantes', 'winner:Communicantes']);
    const without = readFirstMass(planTestMass('2026-07-07', input));
    expect([without.communicantes, without.hancIgitur]).toEqual([null, null]);
  });
});

describe('renvoi et dernier Évangile', () => {
  it.each([
    ['octave de Pâques', '2026-04-07', temporal('Tempora/Pasc0-2', FERIA), 'ite-alleluia'],
    [
      'messe des défunts',
      '2026-07-07',
      sanctoral('07-07', 'Missa Defunctorum ficta;;Duplex;;3'),
      'requiescant',
    ],
    [
      'règle « Benedicamus Domino »',
      '2026-07-07',
      sanctoral('07-07', FEAST, 'Benedicamus Domino'),
      'benedicamus',
    ],
    ['autre jour', '2026-07-07', sanctoral('07-07', FEAST), 'ite'],
  ])('%s', (_, date, input, dismissal) => {
    const mass = readFirstMass(planTestMass(date, input));
    expect([mass.dismissal, mass.lastGospel]).toEqual([dismissal, 'Initium']);
  });
});

describe('messe « Full text »', () => {
  it('Gloria et Credo calculés ; rien après (ordo.pl l. 35-39)', () => {
    const planned = planTestMass('2026-07-07', sanctoral('07-07', FEAST, 'Full text\nGloria\nCredo'));
    const mass = readFirstMass(planned);
    expect(mass.isFullText).toBe(true);
    expect([mass.gloria, mass.credo]).toEqual([true, true]);
    expect([mass.preface, mass.communicantes, mass.hancIgitur, mass.dismissal, mass.lastGospel]).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(mass.commemorations).toEqual([]);
    expect(planned.steps.map((step) => step.ruleId)).toContain('mass.full-text');
  });
});

describe('formulaire et commun', () => {
  it('férie de la semaine de l’Épiphanie avant le 13 janvier : commun Tempora/Epi1-0a', () => {
    const planned = planTestMass('2026-01-12', sanctoral('01-12', 'Feria;;Feria;;2'));
    expect(readFirstMass(planned).commune).toBe('Tempora/Epi1-0a');
    expect(planned.steps.map((step) => step.ruleId)).toContain('precedence.epiphany-week-commune');
  });

  it('office du samedi : « ex C10… » sur une ligne à part de la règle', () => {
    const input = {
      headers: (['horas', 'missa'] as const).flatMap((domain) => [
        { domain, file: 'Commune/C10b', section: 'Rank', text: 'Sanctæ Mariæ Sabbato;;Simplex;;1.3' },
        { domain, file: 'Commune/C10b', section: 'Rule', text: 'Gloria\nPrefatio=Maria=veneratione;' },
      ]),
    };
    const mass = readFirstMass(planTestMass('2027-01-02', input));
    expect(mass.file).toBe('Commune/C10b');
    expect(mass.rule.lines).toEqual(['Gloria', 'Prefatio=Maria=veneratione;', 'ex C10b']);
  });

  it('jour sans en-têtes : une messe, formulaire du temporal', () => {
    const mass = readFirstMass(planTestMass('2026-07-07'));
    expect([mass.file, mass.massNumber, mass.choice]).toEqual(['Tempora/Pent06-2', 1, null]);
  });
});
