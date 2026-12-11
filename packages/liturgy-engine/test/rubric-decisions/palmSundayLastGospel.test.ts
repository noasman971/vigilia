// Point de décision palmSundayLastGospel (en attente ; réglage do ; CR n. 509, 510c) : dernier Évangile
// du dimanche des Rameaux. DO : aucun (règle « no Ultima Evangelium » de `Quad6-0r`, messe après la
// procession, n. 510c) ; option proper-without-procession : dernier Évangile propre, messe sans procession
// (n. 509). Consultée chaque dimanche des Rameaux (31 en 2020-2050, mesuré).
import { describe, expect, it } from 'vitest';
import { officeHeaders } from '../support/liturgical-day.ts';
import { describeMassDecision, planTestMass, readFirstMass } from '../support/mass-plan.ts';

const PALM_SUNDAY = {
  headers: officeHeaders(
    'Tempora/Quad6-0',
    'Dominica in Palmis;;Semiduplex Dominica I classis;;6.9',
    'no Gloria\nCredo\nno Ultima Evangelium',
  ),
};

describe('palmSundayLastGospel', () => {
  it('Rameaux : aucun sous do, Évangile propre sous proper-without-procession', () => {
    const planned = planTestMass('2026-03-29', PALM_SUNDAY);
    expect(readFirstMass(planned).lastGospel).toBeNull();
    expect(describeMassDecision(planned, 'palmSundayLastGospel')).toEqual([
      {
        option: 'do',
        outcomes: { do: 'aucun', 'proper-without-procession': 'Proprium' },
        optionsDisagree: true,
      },
    ]);
    const overrides = { palmSundayLastGospel: 'proper-without-procession' };
    expect(readFirstMass(planTestMass('2026-03-29', PALM_SUNDAY, { overrides })).lastGospel).toBe('Proprium');
  });

  it('autre dimanche : non consultée ; « no Ultima Evangelium » ôte le dernier Évangile', () => {
    const planned = planTestMass('2026-03-22', {
      headers: officeHeaders(
        'Tempora/Quad5-0',
        'Dominica I Passionis;;Semiduplex;;6',
        'no Ultima Evangelium',
      ),
    });
    expect(readFirstMass(planned).lastGospel).toBeNull();
    expect(describeMassDecision(planned, 'palmSundayLastGospel')).toEqual([]);
  });
});
