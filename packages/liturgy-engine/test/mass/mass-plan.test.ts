// Plan de la messe (lot P12) : nombre de messes, Gloria, Credo (port de DO), Communicantes, Hanc igitur,
// renvoi, messe « Full text », commun de la semaine de l'Épiphanie, règle de l'office du samedi. Tables de
// cas sur un instantané de test (titres de remplissage, aucun texte liturgique). Les points de décision
// ont leurs tests dans `test/rubric-decisions/`. Relecture de P12 : branches sans cas en 2020-2050
// (règle du commun, dimanche de l'Avent, octave « Simplex », ancre du renvoi, section absente), règle
// de la messe n sous condition, suffixe pascal du commun, bornes du commun `Epi1-0a`, phrases du Gloria
// et du Credo.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { listMassChoices } from '../../src/mass/mass-formularies.ts';
import { planMass } from '../../src/mass/mass-plan.ts';
import { parseEngineSettings } from '../../src/settings.ts';
import { createTestCalendarData, type TestCalendarInput } from '../support/calendar-data.ts';
import { CLASS_COMMENT, officeHeaders } from '../support/liturgical-day.ts';
import { PREFATIONES_HEADERS, planTestMass, readFirstMass, type TestMassPlan } from '../support/mass-plan.ts';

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

/** Ajoute `Commune/C5` (deux domaines) avec sa règle : la règle du commun est lue si le rang dit « ex ». */
const withCommuneRule = (input: { readonly headers: TestCalendarInput['headers'] }, rule: string) => ({
  ...input,
  headers: [...(input.headers ?? []), ...officeHeaders('Commune/C5', 'Commune fictum;;Duplex;;3', rule)],
});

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
    [
      'dimanche de l’Avent sans « no Gloria » (branche Adv, l. 934)',
      '2026-11-29',
      temporal('Tempora/Adv1-0', 'Dominica I Adventus;;Semiduplex Dominica I classis;;6'),
      false,
    ],
    [
      'commun « no Gloria », règle « Gloria » (garde de la l. 926)',
      '2026-07-07',
      withCommuneRule(sanctoral('07-07', `${FEAST};;ex C5`, 'Gloria'), 'no Gloria'),
      true,
    ],
    [
      'férie, commun « Gloria » (l. 928)',
      '2026-07-07',
      withCommuneRule(temporal('Tempora/Pent06-2', `${FERIA};;ex C5`), 'Gloria'),
      true,
    ],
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
    [
      'rang « Octav… » mais « Simplex » (l. 990) : pas d’octave',
      '2026-07-07',
      temporal('Tempora/Pent06-2', 'Feria infra Octavam fictam;;Simplex;;1'),
      false,
    ],
    [
      'commun « no Credo », règle « Credo » (garde de la l. 1013)',
      '2026-07-07',
      withCommuneRule(sanctoral('07-07', `${FEAST};;ex C5`, 'Credo'), 'no Credo'),
      true,
    ],
    [
      'férie, commun « Credo » (l. 1015)',
      '2026-07-07',
      withCommuneRule(temporal('Tempora/Pent06-2', `${FERIA};;ex C5`), 'Credo'),
      true,
    ],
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

  it('section du Communicantes absente de Ordo/Prefationes : aucune clé (DO : texte vide)', () => {
    const headers = PREFATIONES_HEADERS.filter((header) => header.section !== 'C-common1962');
    const data = createTestCalendarData({ headers, comment: CLASS_COMMENT });
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const mass = planMass(parseCivilDate('2026-07-07'), data, settings).masses[0]!;
    expect([mass.file, mass.communicantes]).toEqual(['Tempora/Pent06-2', null]);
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
    [
      'ligne qui commence par « Benedicamus Domino » sans s’y arrêter (ancre, l. 1254)',
      '2026-07-07',
      sanctoral('07-07', FEAST, 'Benedicamus Domino fictum'),
      'ite',
    ],
  ])('%s', (_, date, input, dismissal) => {
    const mass = readFirstMass(planTestMass(date, input));
    expect([mass.dismissal, mass.lastGospel]).toEqual([dismissal, 'Initium']);
  });
});

describe('messe « Full text » : aucune clé de l’Ordo (ordo.pl l. 35-39)', () => {
  /** Clés de l'Ordo : `null`, et aucune mémoire. */
  const NO_ORDO_KEYS = {
    isFullText: true,
    gloria: null,
    credo: null,
    preface: null,
    communicantes: null,
    hancIgitur: null,
    dismissal: null,
    lastGospel: null,
    coronation: null,
    propagation: null,
    commemorations: [],
  };

  it.each([
    ['règle seule (Vendredi et Samedi saints)', 'Full text'],
    ['règle « Gloria » et « Credo »', 'Full text\nGloria\nCredo'],
    ['règle « no Gloria » et « no Credo » : pas « omis » pour autant', 'Full text\nno Gloria\nno Credo'],
  ])('%s', (_, rule) => {
    const planned = planTestMass('2026-07-07', sanctoral('07-07', FEAST, rule));
    const mass = readFirstMass(planned);
    expect(mass).toMatchObject(NO_ORDO_KEYS);
    expect(mass.explanation.steps.map((step) => step.ruleId)).toEqual(['mass.full-text']);
  });

  it('aucune décision consultée pour rien : ni Credo, ni couronnement, ni leurs étapes', () => {
    const feast = (rule: string) => sanctoral('08-10', 'S. Martyris ficti;;Duplex II classis;;5', rule);
    const settings = { policy: 'current', papalCoronation: { month: 8, day: 10 } };
    const listMassDecisions = (rule: string) => {
      const mass = readFirstMass(planTestMass('2026-08-10', feast(rule), settings));
      return mass.explanation.decisions.map((decision) => decision.decisionId);
    };
    // La même fête, sans « Full text », consulte les deux.
    expect(listMassDecisions('Gloria')).toEqual(
      expect.arrayContaining(['credoSecondClassFeasts', 'papalCoronationAnniversary']),
    );
    expect(listMassDecisions('Full text\nGloria')).toEqual([]);
    const mass = readFirstMass(planTestMass('2026-08-10', feast('Full text\nGloria'), settings));
    expect(mass).toMatchObject(NO_ORDO_KEYS);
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

  it.each([
    ['13 janvier (borne exclue)', '2026-01-13', sanctoral('01-13', 'Feria;;Feria;;2')],
    ['dimanche de la semaine (11 janvier)', '2026-01-11', sanctoral('01-11', 'Feria;;Feria;;2')],
  ])('semaine de l’Épiphanie, %s : pas de commun Tempora/Epi1-0a', (_, date, input) => {
    const planned = planTestMass(date, input);
    expect(readFirstMass(planned).commune).toBeNull();
    expect(planned.steps.map((step) => step.ruleId)).not.toContain('precedence.epiphany-week-commune');
  });

  it('règle sous condition « (si missa brevior) » : relue pour chaque messe (numéro dans les conditions)', () => {
    const choice = 'celebranda aut forma longior aut forma brevior';
    const rule = [choice, '(si missa brevior) LectioL1', 'LectioL5'].join('\n');
    const input = {
      headers: [
        ...officeHeaders('Tempora/Quad1-6', 'Feria;;Feria;;2'),
        {
          domain: 'missa' as const,
          file: 'Tempora/Quad1-6',
          section: 'Rule',
          text: rule,
          isDayDependent: true,
        },
      ],
    };
    const { plan } = planTestMass('2026-02-28', input);
    expect(plan.masses.map((mass) => [mass.file, mass.choice, mass.rule.lines])).toEqual([
      ['Tempora/Quad1-6', 'forma longior', [choice, 'LectioL5']],
      ['Tempora/Quad1-6', 'forma brevior', [choice, 'LectioL1', 'LectioL5']],
    ]);
  });
});

describe('commun en temps pascal (suffixe « p », extract_common l. 1602-1609)', () => {
  /** Fête « ex C2 » d’une date ; `Commune/C2p` dans les domaines donnés. */
  const paschalFeast = (date: string, paschalDomains: readonly ('horas' | 'missa')[]) => ({
    headers: [
      ...officeHeaders(`Sancti/${date.slice(5)}`, `${FEAST};;ex C2`),
      ...officeHeaders('Commune/C2', 'Commune fictum;;Duplex;;3'),
      ...officeHeaders('Commune/C2p', 'Commune fictum;;Duplex;;3', undefined, paschalDomains),
    ],
    fixedEntries: [{ monthDay: date.slice(5), file: `Sancti/${date.slice(5)}` }],
  });

  it.each([
    ['temps pascal, C2p dans l’office (domaine lu pour C2)', '2026-04-22', ['horas'] as const, 'Commune/C2p'],
    ['temps pascal, C2p à la messe seulement', '2026-04-22', ['missa'] as const, 'Commune/C2'],
    ['temps pascal, sans C2p', '2026-04-22', [] as const, 'Commune/C2'],
    ['hors du temps pascal, C2p présent', '2026-07-22', ['horas'] as const, 'Commune/C2'],
  ])('%s', (_, date, domains, commune) => {
    expect(readFirstMass(planTestMass(date, paschalFeast(date, domains))).commune).toBe(commune);
  });
});

describe('phrases du Gloria et du Credo (relecture de P12)', () => {
  /** Phrase de la première étape d'une règle, paramètres mis à la place des « {…} ». */
  function renderStep(planned: TestMassPlan, ruleId: 'mass.gloria' | 'mass.credo'): string {
    const step = planned.steps.find((candidate) => candidate.ruleId === ruleId);
    if (step === undefined) throw new Error(`Étape ${ruleId} absente.`);
    return getRuleCatalogueEntry(ruleId).summary.replace(/\{(\w+)\}/gu, (_, name: string) =>
      String(step.parameters[name]),
    );
  }

  it('férie : « omis » ; dimanche : « dit »', () => {
    const feria = planTestMass('2026-07-07', temporal('Tempora/Pent06-2', FERIA));
    expect([renderStep(feria, 'mass.gloria'), renderStep(feria, 'mass.credo')]).toEqual([
      'Messe 1 : Gloria omis.',
      'Messe 1 : Credo omis.',
    ]);
    const sunday = planTestMass('2026-07-05', temporal('Tempora/Pent06-0', SUNDAY));
    expect([renderStep(sunday, 'mass.gloria'), renderStep(sunday, 'mass.credo')]).toEqual([
      'Messe 1 : Gloria dit.',
      'Messe 1 : Credo dit.',
    ]);
  });
});
