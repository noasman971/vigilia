// Point de décision holyWeekAntiphonAlleluia (latente, provisoire sur `omitted` ; CR n. 195) : « Allelúja » d'une antienne
// pendant la Semaine sainte. DO le garderait (`webdia` l. 683-684, motif jamais atteint) ; aucun texte de ces jours n'a ce
// mot. Textes de remplissage autour du mot.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions } from '../../src/explanation/explanation-step.ts';
import { settleHolyWeekAntiphons } from '../../src/office/prayers/holy-week-alleluia.ts';
import { createDecisionContext } from '../support/calendar-data.ts';
import { createPrayerContext, listNotedRules, TEST_PRAYERS } from '../support/office-prayers.ts';

const TEXT = 'Ant. Antiphona, allelúja.\nR. Responsum, allelúja.';
const WITHOUT = 'Ant. Antiphona.\nR. Responsum, allelúja.';
const OUTCOMES = { do: '« alleluia » gardé', omitted: '« alleluia » ôté' };

/** Texte du lundi saint, règle notée et décision. */
function settle(text: string, decisions = createDecisionContext()) {
  const context = createPrayerContext({ week: 'Quad6', dayOfWeek: 1 }, TEST_PRAYERS, false, decisions);
  const settled = settleHolyWeekAntiphons(context, text);
  const traces = listAppliedDecisions(decisions.recorder).map(({ decisionId, option, outcomes }) => ({
    decisionId,
    option,
    outcomes,
  }));
  return { settled, rules: listNotedRules(context), traces };
}
const decisionId = 'holyWeekAntiphonAlleluia';

describe('holyWeekAntiphonAlleluia', () => {
  it('do : gardé', () => {
    expect(settle(TEXT)).toEqual({
      settled: TEXT,
      rules: ['psalmody.holy-week-alleluia-kept'],
      traces: [{ decisionId, option: 'do', outcomes: OUTCOMES }],
    });
  });

  it('omitted, réglage courant : ôté de l’antienne, pas du répons', () => {
    for (const decisions of [
      createDecisionContext('divinum-officium', { holyWeekAntiphonAlleluia: 'omitted' }),
      createDecisionContext('current'),
    ]) {
      expect(settle(TEXT, decisions)).toEqual({
        settled: WITHOUT,
        rules: ['psalmody.holy-week-alleluia-omitted'],
        traces: [{ decisionId, option: 'omitted', outcomes: OUTCOMES }],
      });
    }
  });

  it('non consultée : aucune antienne avec ce mot', () => {
    expect(settle(WITHOUT)).toEqual({ settled: WITHOUT, rules: [], traces: [] });
  });
});
