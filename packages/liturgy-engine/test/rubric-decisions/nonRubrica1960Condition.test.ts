// Point de décision nonRubrica1960Condition (confirmation, question ouverte) : une variante sous
// « non rubrica 1960 » (10 clés de `missa Tempora/Pasc5-3` et `Pasc5-3t`) est lue avec le contexte
// complet du jour ; sous les rubriques de 1960 elle est fausse, comme chez DO. Seule l'option de DO
// existe ; son issue est figée ici. La liste des mémoires de la messe lit `[Commemoratio Oratio]` du
// gagnant (vigile de l'Ascension) par ce point, avec le temps (`tempore`) dans le contexte (relecture de
// P13). Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { evaluateTextCondition } from '../../src/text/text-conditions.ts';
import { readSection } from '../../src/text/text-resolution.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';
import { computeTestCommemorations } from '../support/commemorations.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { createTestTextLookup } from '../support/mass-texts.ts';

const FILE = 'Tempora/Pasc5-3';
const HEADERS: readonly TestHeader[] = [
  {
    domain: 'missa',
    file: FILE,
    section: 'Secreta Mariæ',
    text: 'Textus primus',
    condition: 'non rubrica 1960',
  },
  { domain: 'missa', file: FILE, section: 'Secreta', text: 'Textus secundus' },
];

/** Texte inclus de remplissage : titre, puis oraison. */
const EMBEDDED_TEXT = ['!Commemoratio ficta', 'Oratio'].join(String.fromCharCode(0x0a));

function describeTraces(decisions: ReturnType<typeof createDecisionContext>) {
  return listAppliedDecisions(decisions.recorder).map((trace) => ({
    decisionId: trace.decisionId,
    option: trace.option,
    outcomes: trace.outcomes,
    optionsDisagree: trace.optionsDisagree,
  }));
}

describe('nonRubrica1960Condition', () => {
  it.each(['divinum-officium', 'current'] as const)('%s : la condition est fausse, trace de DO', (policy) => {
    const decisions = createDecisionContext(policy);
    const context = { subjects: { tempore: 'post Octavam Paschæ', missa: '1', ad: 'missam' } };
    expect(evaluateTextCondition('non rubrica 1960', context, decisions)).toBe(false);
    expect(listRecordedSteps(decisions.recorder).map((step) => [step.ruleId, step.parameters])).toEqual([
      ['texts.non-rubrica-1960', { condition: 'non rubrica 1960', truth: 'fausse' }],
    ]);
    expect(describeTraces(decisions)).toEqual([
      {
        decisionId: 'nonRubrica1960Condition',
        option: 'do',
        outcomes: { do: 'fausse' },
        optionsDisagree: false,
      },
    ]);
  });

  it('variante absente ce jour-là ; une autre condition ne consulte pas le point', () => {
    const decisions = createDecisionContext();
    const reader = {
      data: createTestCalendarData({ headers: HEADERS }),
      texts: createTestTextLookup(HEADERS),
      domain: 'missa' as const,
      date: parseCivilDate('2026-05-13'),
      conditions: { subjects: { tempore: 'post Octavam Paschæ' } },
      decisions,
      sources: [],
    };
    expect(readSection(reader, FILE, 'Secreta Mariæ')).toBeNull();
    expect(readSection(reader, FILE, 'Secreta')).toBe('Textus secundus\n');
    expect(describeTraces(decisions).map((trace) => trace.decisionId)).toEqual(['nonRubrica1960Condition']);
    expect(evaluateTextCondition('tempore paschali', reader.conditions, decisions)).toBe(true);
    expect(listAppliedDecisions(decisions.recorder)).toHaveLength(1);
  });

  it('mémoires de la messe : [Commemoratio Oratio] du gagnant sous la condition, écarté et tracé', () => {
    /** Vigile de l'Ascension avec un texte inclus sous une condition donnée. */
    const vigil = (condition: string) => ({
      headers: [
        ...officeHeaders(FILE, 'Feria IV ficta;;Feria;;2'),
        { domain: 'missa', file: FILE, section: 'Commemoratio Oratio', text: EMBEDDED_TEXT, condition },
      ] satisfies TestHeader[],
    });
    const refused = computeTestCommemorations('2026-05-13', vigil('non rubrica 1960'), { domain: 'missa' });
    expect(refused.day.precedence.winnerFile).toBe(FILE);
    expect(refused.said).toEqual([]);
    expect(
      refused.steps.filter((step) => step.ruleId === 'texts.non-rubrica-1960').map((step) => step.parameters),
    ).toEqual([{ condition: 'non rubrica 1960', truth: 'fausse' }]);
    expect(refused.decisions.map((trace) => [trace.decisionId, trace.option])).toContainEqual([
      'nonRubrica1960Condition',
      'do',
    ]);
    // Le temps est dans le contexte : « tempore paschali » est vraie ce jour-là, sans le point de décision.
    const paschal = computeTestCommemorations('2026-05-13', vigil('tempore paschali'), { domain: 'missa' });
    expect(paschal.said).toEqual([`${FILE}#Commemoratio`]);
    expect(paschal.decisions.map((trace) => trace.decisionId)).not.toContain('nonRubrica1960Condition');
  });
});
