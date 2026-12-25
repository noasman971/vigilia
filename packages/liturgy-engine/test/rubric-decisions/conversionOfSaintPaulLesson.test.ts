// Point de décision conversionOfSaintPaulLesson (en attente ; réglage do ; CR n. 221b) : 3e leçon du 25 janvier. DO dit la
// suite du récit des Actes, écrite au fichier de 1960. Option former-second-nocturn : l'ancien IIe nocturne, réuni.
// Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createTestMatins, showLessons } from '../support/matins.ts';
import { officeSections } from '../support/office-texts.ts';

const FORMER_SECOND_NOCTURN: EngineSettings = {
  policy: 'divinum-officium',
  overrides: { conversionOfSaintPaulLesson: 'former-second-nocturn' },
};

const HEADERS = [
  ...officeSections('Sancti/01-25r', { Lectio1: 'Actus 1.', Lectio2: 'Actus 2.', Lectio4: 'Actus 3.' }),
  ...officeSections('Sancti/01-25', {
    Lectio4: 'Sermo 1.',
    Lectio5: 'Sermo 2.',
    Lectio6: 'Sermo 3.',
    Lectio7: 'Homilia.',
  }),
];

function read(settings?: EngineSettings, file = 'Sancti/01-25r', headers = HEADERS) {
  const context = createTestMatins({
    day: { file, title: 'In Conversione S. Pauli ficta Duplex' },
    rank: 4,
    headers,
    ...(settings === undefined ? {} : { settings }),
  });
  const third = showLessons(context)[2];
  const { recorder } = context.texts.reader.decisions;
  return { third, traces: listAppliedDecisions(recorder), steps: listRecordedSteps(recorder) };
}

describe('conversionOfSaintPaulLesson', () => {
  it('do : la leçon que le fichier de 1960 écrit', () => {
    const { third, traces, steps } = read();
    expect(third).toBe('Actus 3. / Te Deum');
    expect(traces).toMatchObject([
      {
        option: 'do',
        optionsDisagree: true,
        outcomes: { do: 'Actus 3.', 'former-second-nocturn': 'Sermo 1.' },
      },
    ]);
    expect(steps.filter(({ decision }) => decision !== null)).toMatchObject([
      { ruleId: 'matins.lesson-of-saint-paul', decision: { option: 'do' } },
    ]);
  });

  it('former-second-nocturn : les trois leçons de l’ancien IIe nocturne, réunies', () => {
    const { third, traces } = read(FORMER_SECOND_NOCTURN);
    expect(third).toBe('Sermo 1. & Sermo 2. & Sermo 3. / Te Deum');
    expect(traces).toMatchObject([{ option: 'former-second-nocturn', isDoOption: false }]);
  });

  it('non consultée : une autre fête, ni une leçon abrégée', () => {
    expect(read(undefined, 'Sancti/01-25')).toMatchObject({
      third: 'Sermo 1. & Sermo 2. & Sermo 3. / Te Deum',
      traces: [],
    });
    const abridged = [...HEADERS, ...officeSections('Sancti/01-25r', { Lectio94: 'Contracta.' })];
    expect(read(undefined, 'Sancti/01-25r', abridged)).toMatchObject({
      third: 'Contracta. / Te Deum',
      traces: [],
    });
  });
});
