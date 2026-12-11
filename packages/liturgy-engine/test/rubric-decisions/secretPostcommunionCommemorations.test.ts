// Point de décision secretPostcommunionCommemorations (désaccord, question ouverte ; CR n. 480, 505) :
// mémoires de la secrète et de la postcommunion quand une mémoire de la collecte n'a pas de texte pour
// elles. En 2020-2050 (20 mai 2020, 17 mai 2023, 2034, 2045), aucune autre mémoire : DO n'en dit aucune
// à la secrète ni à la postcommunion (dernier test). Cas de DO hors de 2020-2050 : 10 mai 2051 (Pâques le 2 avril, vigile de l'Ascension, IIe
// classe, une mémoire). S. Antonin (Sancti/05-10, vide C4) n'a que sa collecte ; DO cherche secrète et
// postcommunion dans Commune/C4p (suffixe pascal), absent, et dit à leur place Ss. Gordien et Épimaque
// (Sancti/05-10o). Option do : liste refaite pour chaque oraison, comme DO ; same-as-collect : mêmes
// mémoires qu'à la collecte, texte absent marqué absent. Consultée par la composition seulement si les
// listes diffèrent. Titres et sections de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestCalendarInput } from '../support/calendar-data.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { composeTestMass, missaSections, readComposedSection } from '../support/mass-texts.ts';

const DATE = '2051-05-10';
const ORATIONS = { Oratio: 'Oratio diei.\n$Per Dominum', Secreta: 'Secreta diei.\n$Per Dominum' };
const INPUT: TestCalendarInput = {
  headers: [
    ...officeHeaders('Tempora/Pasc5-3', 'Dies fictus;;Semiduplex;;5'),
    ...missaSections('Tempora/Pasc5-3', { ...ORATIONS, Postcommunio: 'Postcommunio diei.\n$Per Dominum' }),
    ...officeHeaders('Sancti/05-10', 'S. Primi;;Duplex;;3;;vide C4'),
    ...missaSections('Sancti/05-10', { Oratio: 'Oratio S. Primi.\n$Per Dominum' }),
    // Commun non pascal : DO ne le lit pas au temps pascal (troisième lecture, non codée).
    { domain: 'horas', file: 'Commune/C4', section: 'Rank', text: 'Commune;;Duplex;;3' },
    { domain: 'horas', file: 'Commune/C4', section: 'Secreta', text: 'Secreta communis.\n$Per Dominum' },
    ...officeHeaders('Sancti/05-10o', 'Ss. Secundorum;;Simplex;;1.1'),
    ...missaSections('Sancti/05-10o', {
      Oratio: 'Oratio Ss. Secundorum.\n$Per Dominum',
      Secreta: 'Secreta Ss. Secundorum.\n$Per Dominum',
      Postcommunio: 'Postcommunio Ss. Secundorum.\n$Per Dominum',
    }),
  ],
  fixedEntries: [
    { monthDay: '05-10', file: 'Sancti/05-10' },
    { monthDay: '05-10', file: 'Sancti/05-10o' },
  ],
};
const OUTCOMES = { do: 'Sancti/05-10o', 'same-as-collect': 'Sancti/05-10' };

/** Traces de la décision au carnet de la composition. */
function describeComposedDecision(composed: ReturnType<typeof composeTestMass>) {
  return composed.mass.explanation.decisions
    .filter((decision) => decision.decisionId === 'secretPostcommunionCommemorations')
    .map(({ option, outcomes, optionsDisagree }) => ({ option, outcomes, optionsDisagree }));
}

describe('secretPostcommunionCommemorations', () => {
  it('option do (réglage courant) : S. Primi à la collecte, Ss. Secundorum à la secrète et à la postcommunion', () => {
    const composed = composeTestMass(DATE, INPUT, { policy: 'current' });
    expect(composed.plan.masses[0]?.commemorations.map((item) => item.id)).toEqual(['Sancti/05-10']);
    expect(readComposedSection(composed, 'Oratio')).toContain(
      '!Commemoratio S. Primi\nv. Oratio S. Primi.\n',
    );
    expect(readComposedSection(composed, 'Secreta')).toBe(
      '\n\nSecreta diei.\n$Per Dominum\n\n\n!Commemoratio Ss. Secundorum\nv. Secreta Ss. Secundorum.\n$Per Dominum\n',
    );
    expect(readComposedSection(composed, 'Postcommunio')).toContain('v. Postcommunio Ss. Secundorum.\n');
    expect(describeComposedDecision(composed)).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
    const steps = composed.mass.explanation.steps.filter(
      (step) => step.ruleId === 'commemorations.mass-oration-list',
    );
    expect(steps.map((step) => step.parameters)).toEqual([
      { mass: 1, oration: 'Secreta', list: 'Sancti/05-10o' },
      { mass: 1, oration: 'Postcommunio', list: 'Sancti/05-10o' },
    ]);
  });

  // La marque tient lieu de toute la mémoire, conclusion comprise : aucune conclusion n'est ajoutée.
  it('option same-as-collect : S. Primi aux trois oraisons, secrète et postcommunion marquées absentes', () => {
    const overrides = { secretPostcommunionCommemorations: 'same-as-collect' };
    const composed = composeTestMass(DATE, INPUT, { policy: 'current', overrides });
    expect(readComposedSection(composed, 'Secreta')).toBe(
      '\n\nSecreta diei.\n$Per Dominum\n\n\n⟦manquant Sancti/05-10:Secreta⟧\n',
    );
    expect(readComposedSection(composed, 'Postcommunio')).toContain('⟦manquant Sancti/05-10:Postcommunio⟧\n');
    expect(readComposedSection(composed, 'Postcommunio')).not.toContain('Secundorum');
    expect(describeComposedDecision(composed).map((trace) => trace.option)).toEqual([
      'same-as-collect',
      'same-as-collect',
    ]);
  });

  it('sans autre mémoire (cas de 2020-2050) : do n’en dit aucune, same-as-collect marque l’absence', () => {
    const headers = (INPUT.headers ?? []).filter((row) => row.file !== 'Sancti/05-10o');
    const input = { headers, fixedEntries: [{ monthDay: '05-10', file: 'Sancti/05-10' }] };
    const outcomes = { do: 'aucune', 'same-as-collect': 'Sancti/05-10' };
    const composed = composeTestMass(DATE, input, { policy: 'current' });
    expect(composed.plan.masses[0]?.commemorations.map((item) => item.id)).toEqual(['Sancti/05-10']);
    // Lignes vides de fin : celles de la section (règle 3 de la composition), aucune mémoire après elles.
    expect(readComposedSection(composed, 'Secreta')?.trimEnd()).toBe('\n\nSecreta diei.\n$Per Dominum');
    expect(readComposedSection(composed, 'Postcommunio')).not.toContain('!Commemoratio');
    expect(describeComposedDecision(composed)).toEqual([
      { option: 'do', outcomes, optionsDisagree: true },
      { option: 'do', outcomes, optionsDisagree: true },
    ]);
    const overrides = { secretPostcommunionCommemorations: 'same-as-collect' };
    const written = composeTestMass(DATE, input, { policy: 'current', overrides });
    expect(readComposedSection(written, 'Secreta')).toContain('⟦manquant Sancti/05-10:Secreta⟧\n');
  });

  it('listes égales : non consultée (la mémoire a sa secrète et sa postcommunion)', () => {
    const headers = [
      ...(INPUT.headers ?? []),
      ...missaSections('Sancti/05-10', {
        Secreta: 'Secreta S. Primi.\n$Per Dominum',
        Postcommunio: 'Postcommunio S. Primi.\n$Per Dominum',
      }),
    ];
    const composed = composeTestMass(DATE, { ...INPUT, headers }, { policy: 'current' });
    expect(readComposedSection(composed, 'Secreta')).toContain('v. Secreta S. Primi.\n');
    expect(describeComposedDecision(composed)).toEqual([]);
  });
});
