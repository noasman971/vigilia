// Point de décision littleOfficeChristmasVespersPrayer (en attente ; réglage do, seule option) : oraison des Vêpres du Petit
// Office au temps de Noël. DO suit le côté des Vêpres de l'office du jour (`or` l. 34, 74-86) : `[Oratio 1]` du formulaire aux
// premières ; aux secondes, que le formulaire n'a pas, celle du commun de la Vierge. Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { TestHour } from '../support/hour-context.ts';
import { officeSections } from '../support/office-texts.ts';
import { createOrationContext, readParts } from '../support/orations.ts';

const FILE = 'Commune/C12N';
const COMMON = 'Commune/C11';
const SECTIONS = { 'Oratio 1': 'v. Prima.', 'Oratio 2': 'v. Laudes.' };

/** Oraison, règles notées, traces de la décision. */
function read({ office, ...given }: TestHour) {
  const context = createOrationContext({
    commune: COMMON,
    sections: SECTIONS,
    texts: officeSections(COMMON, { Oratio: 'v. Communis.' }),
    ...given,
    office: { file: FILE, hour: 'vespers', side: 3, rank: 1, ...office },
  });
  const said = readParts(context).oration?.[0]?.split('\n').at(-1);
  const { recorder } = context.texts.reader.decisions;
  const rules = listRecordedSteps(recorder).map(({ ruleId }) => ruleId);
  return { said, rules, traces: listAppliedDecisions(recorder) };
}

describe('littleOfficeChristmasVespersPrayer', () => {
  it('do, premières Vêpres : l’oraison du formulaire', () => {
    const { said, rules, traces } = read({ office: { side: 1 } });
    expect(said).toBe('v. Prima.');
    expect(rules).toEqual(
      expect.arrayContaining(['littleoffice.christmas-vespers-prayer', 'oration.own-collect']),
    );
    expect(traces).toMatchObject([
      {
        decisionId: 'littleOfficeChristmasVespersPrayer',
        option: 'do',
        isDoOption: true,
        optionsDisagree: false,
        outcomes: { do: `oraison de ${FILE}` },
      },
    ]);
  });

  it('do, secondes Vêpres : celle du commun de la Vierge', () => {
    const { said, rules, traces } = read({});
    expect(said).toBe('v. Communis.');
    expect(rules).toContain('oration.common-collect');
    expect(traces).toMatchObject([{ outcomes: { do: `oraison de ${COMMON}` } }]);
  });

  it('do, oraison absente de la base : une absence, jamais celle de Laudes', () => {
    const { said, rules, traces } = read({ sections: {}, texts: [] });
    expect(said).toBe(`<${FILE} [Oratio]>`);
    expect(rules.filter((rule) => rule.startsWith('oration.'))).toEqual([]);
    expect(traces).toMatchObject([{ outcomes: { do: 'oraison absente' } }]);
  });

  it.each<[string, TestHour['office'], string]>([
    ['Laudes', { hour: 'lauds', side: 2 }, 'v. Laudes.'],
    ['un autre formulaire', { file: 'Commune/C12', side: 1 }, 'v. Prima.'],
  ])('non consultée : %s', (_, office, expected) => {
    const { said, traces } = read({ office: { ...office } });
    expect(said).toBe(expected);
    expect(traces).toEqual([]);
  });
});
