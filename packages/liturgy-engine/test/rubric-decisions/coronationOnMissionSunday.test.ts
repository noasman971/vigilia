// Point de décision coronationOnMissionSunday (latent, question ouverte ; CR n. 444, 445, 449, 453) :
// oraison du couronnement dite un dimanche des Missions sous l'option sub-unica de missionSundayCollect.
// Option do (réglage courant, forme de DO) : oraison du pape jointe, Propagation de la foi dite en
// mémoire ; coronation-only : Propagation omise (n. 445, ordre de n. 444c). Consultée au plan, avant les
// mémoires, seulement si l'oraison du couronnement est dite ce jour-là (jour réglé du 18 au 24 octobre).
// Aucun cas en 2020-2050 sans réglage. Textes de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestCalendarInput } from '../support/calendar-data.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';
import { composeTestMass, missaSections, readComposedSection } from '../support/mass-texts.ts';

/** 19 octobre 2025 : dimanche des Missions (XIXe après la Pentecôte), sans fête. */
const DATE = '2025-10-19';
const INPUT: TestCalendarInput = {
  headers: [
    ...officeHeaders('Tempora/Pent19-0', 'Dominica XIX;;Semiduplex;;5'),
    ...missaSections('Tempora/Pent19-0', { Oratio: 'Oratio dominicae ficta.\n$Per Dominum' }),
    ...missaSections('Tempora/10-DUP', {
      'Commemoratio Oratio': '!Pro propagatione ficta\nOratio propagationis.\n$Per Dominum',
    }),
    ...missaSections('Commune/Coronatio', { Oratio: 'Oratio pro N.p ficta.\n$Per Dominum' }),
  ],
};
const PIUS = { accusative: 'Pium', ablative: 'Pio' };
const CORONATION = { policy: 'current', papalCoronation: { month: 10, day: 19 }, popeName: PIUS } as const;
const COMMEMORATION = 'Propagation de la foi dite en mémoire';
const OMITTED = 'Propagation de la foi omise';

describe('coronationOnMissionSunday', () => {
  it('option do (réglage courant) : Propagation dite en mémoire, comme chez DO', () => {
    const planned = planTestMass(DATE, INPUT, CORONATION);
    const mass = readFirstMass(planned);
    expect(mass.coronation).toEqual({ popeName: PIUS });
    expect(mass.propagation).toBe('commemoration');
    expect(mass.commemorations.map((item) => item.id)).toEqual(['pro-fidei-propagatione']);
    expect(describeMassDecision(planned, 'coronationOnMissionSunday')).toEqual([
      { option: 'do', outcomes: { do: COMMEMORATION, 'coronation-only': OMITTED }, optionsDisagree: true },
    ]);
    expect(planned.steps.map((step) => step.ruleId)).toContain('mass.coronation-mission-sunday');
    const composed = composeTestMass(DATE, INPUT, CORONATION);
    expect(readComposedSection(composed, 'Oratio')).toBe(
      '$Oremus\n\n\nOratio dominicae ficta.\n\n\n_\n$Papa\nOratio pro Pium ficta.\n$Per Dominum\n\n' +
        '_\n$Oremus\n\n!Pro propagatione ficta\nOratio propagationis.\n$Per Dominum\n',
    );
  });

  it('option coronation-only : Propagation omise, oraison du pape seule jointe', () => {
    const settings = { ...CORONATION, overrides: { coronationOnMissionSunday: 'coronation-only' } };
    const planned = planTestMass(DATE, INPUT, settings);
    const mass = readFirstMass(planned);
    expect(mass.propagation).toBe('omitted');
    expect(mass.commemorations).toEqual([]);
    expect(describeMassDecision(planned, 'coronationOnMissionSunday')[0]?.option).toBe('coronation-only');
    expect(readComposedSection(composeTestMass(DATE, INPUT, settings), 'Oratio')).toBe(
      '$Oremus\n\n\nOratio dominicae ficta.\n\n\n_\n$Papa\nOratio pro Pium ficta.\n$Per Dominum\n\n',
    );
  });

  it('non consultée sans oraison du couronnement, ni sous l’option do de missionSundayCollect', () => {
    const withoutCoronation = planTestMass(DATE, INPUT, { policy: 'current' });
    expect(readFirstMass(withoutCoronation).propagation).toBe('sub-unica');
    expect(describeMassDecision(withoutCoronation, 'coronationOnMissionSunday')).toEqual([]);
    const fidelity = planTestMass(DATE, INPUT, { ...CORONATION, policy: 'divinum-officium' });
    expect(readFirstMass(fidelity).propagation).toBe('commemoration');
    expect(describeMassDecision(fidelity, 'coronationOnMissionSunday')).toEqual([]);
    const missionCollectDo = { ...CORONATION, overrides: { missionSundayCollect: 'do' } };
    expect(
      describeMassDecision(planTestMass(DATE, INPUT, missionCollectDo), 'coronationOnMissionSunday'),
    ).toEqual([]);
  });

  it('autre dimanche que celui des Missions : pas de forme de la Propagation', () => {
    const settings = { ...CORONATION, papalCoronation: { month: 10, day: 26 } };
    const planned = planTestMass('2025-10-26', INPUT, settings);
    expect(readFirstMass(planned).propagation).toBeNull();
    expect(describeMassDecision(planned, 'coronationOnMissionSunday')).toEqual([]);
  });
});
