// Fichiers nommés par le code de DO et clés des en-têtes, sur la base publique (npm run test:contenu ;
// ADR 0008, section 5.3 ; lot P09). Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { makeHeadersKey, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeCalendarCandidates,
  createExplanationRecorder,
  findFileHeaders,
  findHeaderReadingDomain,
  makeCalendarHeadersKey,
  parseCivilDate,
  SPECIAL_FILES,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);

describe('clé des en-têtes', () => {
  test('le moteur et le lecteur composent la même clé', () => {
    for (const [domain, file] of [
      ['horas', 'Tempora/Nat2-0'],
      ['missa', 'Commune/Propaganda'],
      ['horas', 'Sancti/07-16sab'],
    ] as const) {
      expect(makeCalendarHeadersKey(domain, file)).toBe(makeHeadersKey(domain, file));
    }
    for (const key of data.headers.keys()) {
      const headers = data.headers.get(key)!;
      expect(makeCalendarHeadersKey(headers.domain, headers.file)).toBe(key);
    }
  });
});

describe('fichiers spéciaux (special-files.ts)', () => {
  test.each(Object.entries(SPECIAL_FILES))(
    '%s : présent dans ses domaines, et seulement là',
    (_name, special) => {
      for (const domain of ['horas', 'missa'] as const) {
        const isPresent = findFileHeaders(data, domain, special.file) !== undefined;
        const domains: readonly string[] = special.domains;
        expect(isPresent, `${domain} ${special.file}`).toBe(domains.includes(domain));
      }
    },
  );

  test('la messe lit dans l’office un fichier spécial absent de missa (setupstring)', () => {
    expect(findHeaderReadingDomain(data, 'missa', SPECIAL_FILES.carmelSaturday.file)).toBe('horas');
  });
});

describe('remplacements du temporal (Generale.txt)', () => {
  test('25 lignes, toutes du temporal vers le temporal, cibles présentes dans un domaine', () => {
    expect(data.temporalSubstitutions.size).toBe(25);
    for (const [from, to] of data.temporalSubstitutions) {
      expect(from, from).toMatch(/^Tempora\//u);
      expect(to, from).toMatch(/^Tempora\//u);
      const present = (['horas', 'missa'] as const).some(
        (domain) => findFileHeaders(data, domain, to) !== undefined,
      );
      expect(present, to).toBe(true);
    }
  });
});

describe('candidats du calendrier sur la base', () => {
  function candidates(date: string, domain: 'horas' | 'missa') {
    const context = {
      settings: { policy: 'divinum-officium' as const, overrides: {} },
      recorder: createExplanationRecorder(),
    };
    return computeCalendarCandidates(parseCivilDate(date), domain, data, context);
  }

  test('2026-09-23 : mercredi des Quatre-Temps de septembre (093-3), titre de la semaine du mois', () => {
    const { temporal } = candidates('2026-09-23', 'horas');
    expect(temporal.office?.monthWeek).toBe('093-3');
    expect(temporal.office?.monthWeekDecision?.decisionId).toBe('septemberEmberDays');
  });

  test('2026-12-21 : férie de l’Avent portée à 4.9', () => {
    const { temporal } = candidates('2026-12-21', 'missa');
    expect(temporal.office?.isAdventFeriaRaised).toBe(true);
    expect(temporal.office?.rank?.rank).toBe(4.9);
  });

  test('2035-04-02 : Annonciation transférée, calendrier du jour effacé', () => {
    const { sanctoral } = candidates('2035-04-02', 'horas');
    expect(sanctoral.file).toBe('Sancti/03-25');
    expect(sanctoral.commemorations).toEqual([]);
    expect(sanctoral.calendarFiles.length).toBeGreaterThan(0);
    expect(sanctoral.arrivalDecision?.decisionId).toBe('transferArrivalDayCommemorations');
  });
});
