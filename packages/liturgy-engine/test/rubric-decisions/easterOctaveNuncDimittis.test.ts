// Point de décision easterOctaveNuncDimittis (en attente ; réglage do ; CR n. 190) : antiennes du Nunc dimíttis à
// Complies, de Pâques au vendredi de son octave. DO lit `[Ant 43]` : une antienne avant, une autre après. Option
// no-antiphon : aucune, comme aux psaumes de ces jours-là. Consultée quand l'office a cette section. Textes de
// remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { selectComplineCanticle } from '../../src/office/compline/compline-texts.ts';
import type { PsalmAntiphon } from '../../src/office/office-types.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createTestMinorHour, type TestMinorHour } from '../support/minor-hours.ts';
import { officeSections } from '../support/office-texts.ts';

const EASTER = { file: 'Tempora/Pasc0-0', week: 'Pasc0', side: 3, dayOfWeek: 0 } as const;
const ORDINARY = officeSections('Psalterium/Special/Minor Special', { 'Ant 4': 'Ordinaria * ficta.\n' });
const OWN = 'Paschalis * ficta.\nHæc * ficta.\n';

/** Antiennes avant et après, règles notées, traces de la décision. */
function readCanticle(settings?: EngineSettings, day: TestMinorHour['day'] = EASTER, own = OWN) {
  const headers = [...ORDINARY, ...officeSections(EASTER.file, { 'Ant 43': own })];
  const context = createTestMinorHour({
    hour: 'compline',
    headers,
    day,
    ...(settings === undefined ? {} : { settings }),
  });
  const { antiphon, closingAntiphon } = selectComplineCanticle(context);
  const describeAntiphon = (found: PsalmAntiphon | null) => (found?.kind === 'said' ? found.text : null);
  const { recorder } = context.texts.reader.decisions;
  return {
    antiphons: [describeAntiphon(antiphon), describeAntiphon(closingAntiphon)],
    rules: listRecordedSteps(recorder).map(({ ruleId }) => ruleId),
    traces: listAppliedDecisions(recorder),
  };
}

describe('easterOctaveNuncDimittis', () => {
  it('do : une antienne avant, une autre après, sans « Allelúja » ajouté à celle-ci', () => {
    const { antiphons, rules, traces } = readCanticle();
    expect(antiphons).toEqual(['Paschalis * ficta, allelúja.', 'Hæc * ficta.']);
    expect(rules).toContain('compline.easter-canticle-antiphons');
    expect(traces).toMatchObject([
      { decisionId: 'easterOctaveNuncDimittis', option: 'do', isDoOption: true, optionsDisagree: true },
    ]);
  });

  it('no-antiphon : aucune, ni avant ni après', () => {
    const { antiphons, rules, traces } = readCanticle({
      policy: 'divinum-officium',
      overrides: { easterOctaveNuncDimittis: 'no-antiphon' },
    });
    expect(antiphons).toEqual([null, null]);
    expect(rules).toEqual(['compline.easter-canticle-without-antiphon']);
    expect(traces).toMatchObject([{ option: 'no-antiphon', isDoOption: false, optionsDisagree: true }]);
  });

  it('une seule ligne sert avant et après', () => {
    expect(readCanticle(undefined, EASTER, 'Una * ficta, allelúja.').antiphons).toEqual([
      'Una * ficta, allelúja.',
      'Una * ficta, allelúja.',
    ]);
  });

  it.each([
    ['un autre côté : la section 43 n’est pas lue', { ...EASTER, side: 1 }, 'Ordinaria * ficta, allelúja.'],
    ['un autre office', {}, 'Ordinaria * ficta.'],
  ] as const)('non consultée : %s', (_, day, expected) => {
    const { antiphons, traces } = readCanticle(undefined, day);
    expect(antiphons).toEqual([expected, null]);
    expect(traces).toEqual([]);
  });
});
