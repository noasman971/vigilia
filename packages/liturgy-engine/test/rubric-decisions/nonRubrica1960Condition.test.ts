// Point de décision nonRubrica1960Condition (confirmation, question ouverte) : une variante sous
// « non rubrica 1960 » (10 clés de `missa Tempora/Pasc5-3` et `Pasc5-3t`) est lue avec le contexte
// complet du jour ; sous les rubriques de 1960 elle est fausse, comme chez DO. Seule l'option de DO
// existe ; son issue est figée ici. Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { evaluateTextCondition } from '../../src/text/text-conditions.ts';
import { readSection } from '../../src/text/text-resolution.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';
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
});
