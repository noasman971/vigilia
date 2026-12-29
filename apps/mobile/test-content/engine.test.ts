// Moteur de l'app sur la base publique, ouverte comme dans l'app (`createOpenContent`) : mêmes résultats que
// le moteur sans mémoire, mêmes objets rendus, mémoire bornée. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import {
  composeMass,
  composeOrdinary,
  computeLiturgicalDay,
  convertDayOfYearToDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  parseCivilDate,
  planMass,
} from '@vigilia/liturgy-engine';
import { createOpenContent } from '../src/content/open-content.ts';
import { createAppEngine, selectEngineSettings } from '../src/liturgy/engine.ts';
import { createNodeConnection } from '../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());

const createEngine = () => createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

/** Jours de suite, à partir du 1er janvier 2026. */
const listDates = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    formatCivilDate(convertDayOfYearToDate(2026 + Math.floor(index / 365), (index % 365) + 1)),
  );

describe('createAppEngine', () => {
  test('rend les résultats du moteur', () => {
    const engine = createEngine();
    for (const iso of ['2026-04-03', '2026-10-07', '2026-12-23', '2026-12-25']) {
      const date = parseCivilDate(iso);
      const plan = planMass(date, content.data, DEFAULT_ENGINE_SETTINGS);
      expect(engine.day(iso)).toEqual(computeLiturgicalDay(date, content.data, DEFAULT_ENGINE_SETTINGS));
      expect(engine.plan(iso)).toEqual(plan);
      for (const { massNumber } of plan.masses) {
        const mass = composeMass(plan, massNumber, content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
        expect(engine.mass(iso, massNumber)).toEqual(mass);
        expect(engine.ordinary(iso, massNumber)).toEqual(
          composeOrdinary(plan, massNumber, content.data, content.texts, DEFAULT_ENGINE_SETTINGS),
        );
      }
    }
  });

  test('rend le même objet à la même demande, et sépare les messes d’un même jour', () => {
    const engine = createEngine();
    expect(engine.day('2026-12-23')).toBe(engine.day('2026-12-23'));
    expect(engine.plan('2026-12-23')).toBe(engine.plan('2026-12-23'));
    const [first, second] = engine.plan('2026-12-25').masses.map(({ massNumber }) => massNumber);
    expect(engine.mass('2026-12-25', first ?? -1)).toBe(engine.mass('2026-12-25', first ?? -1));
    expect(engine.mass('2026-12-25', first ?? -1)).not.toEqual(engine.mass('2026-12-25', second ?? -1));
    const ordinary = engine.ordinary('2026-12-25', first ?? -1);
    expect(engine.ordinary('2026-12-25', first ?? -1)).toBe(ordinary);
    expect(engine.ordinary('2026-12-25', second ?? -1).file).not.toBe(ordinary.file);
  });

  test('garde 400 jours, les derniers demandés', { timeout: 60_000 }, () => {
    const engine = createEngine();
    const dates = listDates(401);
    const [first = '', second = ''] = dates;
    const kept = dates.slice(0, 400).map((date) => engine.day(date));
    // Le premier vient d'être redemandé : c'est le deuxième qui cède sa place au 401e.
    expect(engine.day(first)).toBe(kept[0]);
    engine.day(dates[400] ?? '');
    expect(engine.day(first)).toBe(kept[0]);
    expect(engine.day(second)).not.toBe(kept[1]);
    expect(engine.day(second)).toEqual(kept[1]);
  });

  test.each(['mass', 'ordinary'] as const)('garde 20 messes : %s', { timeout: 60_000 }, (method) => {
    const engine = createEngine();
    const dates = listDates(21);
    const compose = (date: string) => engine[method](date, engine.plan(date).masses[0]?.massNumber ?? -1);
    const [first = '', second = ''] = dates;
    const kept = dates.slice(0, 20).map(compose);
    expect(compose(first)).toBe(kept[0]);
    compose(dates[20] ?? '');
    expect(compose(first)).toBe(kept[0]);
    expect(compose(second)).not.toBe(kept[1]);
  });

  test('le nom du pape des réglages arrive au couronnement', () => {
    const settings = {
      ...selectEngineSettings({
        popeName: { accusative: 'Nomen', ablative: 'Nomine' },
        bishopName: { accusative: '', ablative: '' },
      }),
      papalCoronation: { month: 5, day: 18 },
    };
    const composeAll = (engineSettings: typeof DEFAULT_ENGINE_SETTINGS) => {
      const engine = createAppEngine(content.data, content.texts, engineSettings);
      return engine
        .plan('2026-05-18')
        .masses.flatMap(({ massNumber }) => engine.mass('2026-05-18', massNumber).sections)
        .map((section) => section.text)
        .join('\n');
    };
    expect(composeAll(settings)).toContain('Nomen');
    expect(composeAll({ ...DEFAULT_ENGINE_SETTINGS, papalCoronation: { month: 5, day: 18 } })).not.toContain(
      'Nomen',
    );
  });
});
