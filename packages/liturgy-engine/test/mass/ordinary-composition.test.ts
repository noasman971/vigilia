// `composeOrdinary` face à `composeMass` : explication, rubriques des propres montrées ou ôtées (Jeudi
// saint), valeur des appels pour la comparaison. Ordo et textes de remplissage.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import type { ExplanationStep } from '../../src/explanation/explanation-step.ts';
import { composeMass } from '../../src/mass/compose-mass.ts';
import { planMass } from '../../src/mass/mass-plan.ts';
import { readOrdinaryCalls } from '../../src/mass/ordinary/compose-ordinary.ts';
import { ORDINARY_CALL_NAMES } from '../../src/mass/ordinary/ordinary-calls.ts';
import { readCallToken } from '../../src/mass/ordinary/ordinary-script.ts';
import { parseEngineSettings } from '../../src/settings.ts';
import { createTestCalendarData } from '../support/calendar-data.ts';
import { CLASS_COMMENT, officeHeaders } from '../support/liturgical-day.ts';
import {
  composeTestOrdinary,
  listPieceTexts,
  ORDINARY_HEADERS,
  TEST_ORDO,
  TEST_PROPERS,
  type TestMassDay,
} from '../support/mass-ordinary.ts';
import { createTestTextLookup, missaSections } from '../support/mass-texts.ts';

const HOLY_THURSDAY: TestMassDay = {
  date: '2026-04-02',
  file: 'Tempora/Quad6-4',
  rank: 'Feria Quinta;;Feria privilegiata;;7',
};

/** Phrase d'une étape, paramètres mis ; une accolade restée se voit. */
const describeStep = ({ ruleId, parameters }: ExplanationStep): string =>
  Object.entries(parameters).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, () => String(value)),
    getRuleCatalogueEntry(ruleId).summary,
  );

describe('explication : ce qui change d’un jour à l’autre', () => {
  const listPhrases = (day: TestMassDay) =>
    composeTestOrdinary(day)
      .ordinary.explanation.steps.filter((step) => step.ruleId.startsWith('mass.ordinary-'))
      .map(describeStep);

  it('messe basse ordinaire : rien ; Gloria et Credo sont déjà expliqués par le plan', () => {
    expect(listPhrases({ rule: 'no Gloria' })).toEqual([]);
  });

  it('messe des défunts', () => {
    expect(listPhrases({ rank: 'Defunctorum ficta;;Duplex;;3', rule: 'Defunctorum' })).toEqual([
      'Messe 1 : psaume Iudica me omis (messe des défunts).',
      'Messe 1 : Gloria Patri du psaume du Lavabo omis (messe des défunts).',
      'Messe 1 : prière pour la paix, avant la communion, omise (messe des défunts).',
      'Messe 1 : bénédiction de la fin omise (messe des défunts).',
    ]);
  });

  it('règles du formulaire', () => {
    expect(listPhrases({ rule: 'omit Incipit\nno Qui Dixisti\nno Benedictio\nLectioL' })).toEqual([
      "Messe 1 : prières au bas de l'autel omises (règle du formulaire).",
      "Messe 1 : prières au bas de l'autel omises ; encensement montré avant l'introït.",
      'Messe 1 : prière pour la paix, avant la communion, omise (règle du formulaire).',
      'Messe 1 : bénédiction de la fin omise (règle du formulaire).',
      'Messe 1 : Dominus vobiscum d’avant la collecte omis (leçons avant la collecte).',
    ]);
  });

  it('« Passio » : le dialogue omis est expliqué, avec son numéro du Code', () => {
    expect(listPhrases({ rule: 'Passio' })).toEqual([
      "Messe 1 : Dominus vobiscum, Sequentia et Gloria tibi d'avant l'Évangile omis (Évangile de la Passion).",
    ]);
  });

  it('Jeudi saint : forme solennelle, psaume et Gloria Patri ; l’introït et le Lavabo font deux étapes', () => {
    expect(listPhrases(HOLY_THURSDAY)).toEqual([
      'Messe 1 : Jeudi saint, forme de la messe solennelle, comme chez Divinum Officium.',
      'Messe 1 : psaume Iudica me omis (temps de la Passion).',
      "Messe 1 : Gloria Patri de l'introït omis (temps de la Passion).",
      'Messe 1 : Gloria Patri du psaume du Lavabo omis (temps de la Passion).',
    ]);
  });

  it('prière pour la paix : aux défunts, une rubrique de l’Ordo ; par la règle du formulaire, DO seul', () => {
    const readSource = (day: TestMassDay) =>
      composeTestOrdinary(day)
        .ordinary.explanation.steps.filter((step) => step.ruleId.includes('prayer-for-peace'))
        .map(({ ruleId }) => getRuleCatalogueEntry(ruleId))
        .map(({ isDoOnly, citations }) => [isDoOnly, citations.map((citation) => citation.source)]);
    expect(readSource({ rank: 'Defunctorum ficta;;Duplex;;3', rule: 'Defunctorum' })).toEqual([
      [false, ['OM']],
    ]);
    expect(readSource({ rule: 'no Qui Dixisti' })).toEqual([[true, []]]);
  });

  it('les étapes et les décisions des propres viennent d’abord, celles de l’ordinaire ensuite', () => {
    const { mass, ordinary } = composeTestOrdinary({
      rule: 'omit Incipit',
      headers: [
        {
          domain: 'missa',
          file: 'Sancti/07-07',
          section: 'Lectio',
          condition: 'non rubrica 1960',
          text: 'Lectio altera ficta',
        },
      ],
    });
    const own = mass.explanation;
    expect(own.steps.map((step) => step.ruleId)).toContain('texts.non-rubrica-1960');
    expect(own.decisions.map((trace) => trace.decisionId)).toContain('nonRubrica1960Condition');
    const { steps, decisions } = ordinary.explanation;
    expect(steps.slice(0, own.steps.length)).toEqual(own.steps);
    expect(steps.slice(own.steps.length).map((step) => step.ruleId)).toEqual([
      'mass.ordinary-foot-of-the-altar',
      'mass.ordinary-incensation',
    ]);
    expect(decisions.map((trace) => trace.decisionId)).toEqual([
      ...own.decisions.map((trace) => trace.decisionId),
      'lowMassIncensation',
    ]);
  });

  it('une omission d’une autre partie n’a pas d’étape', () => {
    expect(listPhrases({ rule: 'omit Kyrie' })).toEqual([]);
  });
});

describe('rubriques des propres', () => {
  const MANDATUM = '!!Titulus lotionis\n!Rubrica (longa) ficta\nv. Antiphona (repetitur) ficta\n';
  const day: TestMassDay = { ...HOLY_THURSDAY, rule: 'Maundi', sections: { Maundi: MANDATUM } };

  it('composeMass : ôtées, comme DO sans rubriques ; l’ordinaire les montre, parenthèses marquées', () => {
    const composed = composeTestOrdinary(day);
    const gospel = composed.mass.sections.find((item) => item.section === 'Evangelium')!.text;
    expect(gospel).toBe(
      'v. Evangelium fictum\n$Gloria tibi\n\n$Laus tibi\n_\n_\n!!Titulus lotionis\nv. Antiphona  ficta\n\n\n',
    );
    expect(listPieceTexts(composed, 'gospel')).toEqual([
      'D. Forma sollemnis',
      'v. Evangelium fictum',
      'R. Gloria ficta',
      'R. Laus ficta',
      '_\n_\n!!Titulus lotionis\n!Rubrica <<longa>> ficta\nv. Antiphona <<repetitur>> ficta',
      '!Post formam sollemnem',
    ]);
  });

  it('préface : ses lignes de rubrique ôtées par composeMass, gardées par l’ordinaire', () => {
    const preface = '!Rubrica ficta\nv. Textus fictus';
    const common = ORDINARY_HEADERS.map((header) =>
      header.file === 'Ordo/Prefationes' && !/^[CH]-/.test(header.section)
        ? { ...header, text: preface }
        : header,
    );
    const composed = composeTestOrdinary({ common });
    expect(listPieceTexts(composed, 'preface')).toContain(preface);
  });
});

describe('readOrdinaryCalls : ce que `expand` rend à DO, avant tout autre développement', () => {
  /** Valeur des appels d'une fête du 7 juillet. */
  function readCalls(tokens: readonly string[], rule = '') {
    const file = 'Sancti/07-07';
    const headers = [
      ...ORDINARY_HEADERS,
      ...officeHeaders(file, 'S. Ficti;;Duplex;;3', rule),
      ...missaSections(file, TEST_PROPERS),
    ];
    const fixedEntries = [{ monthDay: '07-07', file }];
    const data = createTestCalendarData({ headers, fixedEntries, comment: CLASS_COMMENT });
    const settings = parseEngineSettings({ policy: 'divinum-officium' });
    const plan = planMass(parseCivilDate('2026-07-07'), data, settings);
    const texts = createTestTextLookup(headers);
    const masses = [{}, { showsRubrics: false }].map((options) =>
      composeMass(plan, 1, data, texts, settings, options),
    );
    expect(masses[0]).toEqual(masses[1]);
    return Object.fromEntries(readOrdinaryCalls(plan, 1, tokens, data, texts, settings));
  }

  it('fonctions et prières ; vide si l’appel ne donne rien', () => {
    const tokens = ['&Gloria', '&hancigitur', '&Vidiaquam', '&Communio_Populi', '&Ultimaev', '$Per Dominum'];
    expect(readCalls(tokens)).toEqual({
      '&Gloria': 'V. Doxologia ficta\nR. Responsum fictum',
      '&hancigitur': '',
      '&Vidiaquam': '',
      '&Communio_Populi': '',
      '&Ultimaev': 'V. Initium fictum\n$Gloria tibi\n!Fict. 1, 1\nTextus ultimus\n$Deo gratias',
      '$Per Dominum': 'r. Per fictum\nR. Finis',
    });
    expect(readCalls(['&Ultimaev', '&DominusVobiscum'], 'no Ultima Evangelium\nLectioL')).toEqual({
      '&Ultimaev': '',
      '&DominusVobiscum': '',
    });
  });

  it('chaque fonction « & » de l’Ordo de remplissage est connue, et toutes y sont', () => {
    const functions = TEST_ORDO.map(readCallToken).filter((token) => token?.startsWith('&'));
    expect([...new Set(functions)].sort()).toEqual([...ORDINARY_CALL_NAMES].sort());
  });
});
