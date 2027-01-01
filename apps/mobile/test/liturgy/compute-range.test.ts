// Calcul par tranches : ordre, main rendue, arrêt. L'horloge est simulée ; un jour y dure un temps choisi.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { computeRange } from '../../src/liturgy/compute-range.ts';

const DATES = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];

afterEach(() => void vi.restoreAllMocks());

/** Lance le calcul de `DATES`, à `duration` ms par jour. */
function computeSlowDays(duration: number, signal: { readonly aborted: boolean } = { aborted: false }) {
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const pause = vi.spyOn(globalThis, 'setTimeout');
  const done: string[] = [];
  const finished = computeRange(DATES, {
    signal,
    onDay(date) {
      clock += duration;
      done.push(date);
    },
  });
  return { done, finished, pause };
}

describe('computeRange', () => {
  test('la première tranche est faite tout de suite, puis la main est rendue entre deux', async () => {
    const { done, finished, pause } = computeSlowDays(4);
    expect(done).toEqual(DATES.slice(0, 2));
    await expect(finished).resolves.toBe(true);
    expect(done).toEqual(DATES);
    expect(pause).toHaveBeenCalledTimes(2);
  });

  test('un jour plus long que la tranche avance quand même', async () => {
    const { done, finished, pause } = computeSlowDays(50);
    expect(done).toEqual(DATES.slice(0, 1));
    await expect(finished).resolves.toBe(true);
    expect(done).toEqual(DATES);
    expect(pause).toHaveBeenCalledTimes(4);
  });

  test('un calcul de fond attend aussi pour sa première tranche', async () => {
    const done: string[] = [];
    const onDay = (date: string) => void done.push(date);
    const finished = computeRange(DATES, { signal: { aborted: false }, isBackground: true, onDay });
    expect(done).toEqual([]);
    await expect(finished).resolves.toBe(true);
    expect(done).toEqual(DATES);
  });

  test('un calcul de fond quitté avant sa première tranche ne calcule rien', async () => {
    const controller = new AbortController();
    const onDay = vi.fn();
    const finished = computeRange(DATES, { signal: controller.signal, isBackground: true, onDay });
    controller.abort();
    await expect(finished).resolves.toBe(false);
    expect(onDay).not.toHaveBeenCalled();
  });

  test('s’arrête dès que l’écran est quitté', async () => {
    const controller = new AbortController();
    const { done, finished } = computeSlowDays(4, controller.signal);
    controller.abort();
    await expect(finished).resolves.toBe(false);
    expect(done).toEqual(DATES.slice(0, 2));
  });

  test('un calcul qui échoue arrête tout et rend son erreur', async () => {
    const onDay = () => {
      throw new Error('calcul');
    };
    await expect(computeRange(DATES, { signal: { aborted: false }, onDay })).rejects.toThrow('calcul');
  });
});
