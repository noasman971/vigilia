// Reprendre un long travail dès que le téléphone est libre ; sans ce temps libre (Node), au tour suivant.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { waitForFreeTime, whenFree } from '../../src/device/free-time.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Téléphone dont le temps libre ne vient que quand le test le donne. */
function simulateFreeTime() {
  const waiting = new Map<number, () => void>();
  let last = 0;
  vi.stubGlobal('requestIdleCallback', (run: () => void) => {
    last += 1;
    waiting.set(last, run);
    return last;
  });
  vi.stubGlobal('cancelIdleCallback', (handle: number) => waiting.delete(handle));
  const give = () => {
    for (const [handle, run] of [...waiting]) {
      waiting.delete(handle);
      run();
    }
  };
  return { waiting, give };
}

describe('sur un téléphone', () => {
  test('le travail attend le temps libre, sans minuteur', () => {
    const { give } = simulateFreeTime();
    const timer = vi.spyOn(globalThis, 'setTimeout');
    const run = vi.fn();
    whenFree(run);
    expect(run).not.toHaveBeenCalled();
    give();
    expect(run).toHaveBeenCalledOnce();
    expect(timer).not.toHaveBeenCalled();
  });

  test('on peut y renoncer', () => {
    const { give, waiting } = simulateFreeTime();
    const run = vi.fn();
    whenFree(run)();
    expect(waiting.size).toBe(0);
    give();
    expect(run).not.toHaveBeenCalled();
  });

  test('l’attente finit au temps libre', async () => {
    const { give } = simulateFreeTime();
    const waited = waitForFreeTime();
    give();
    await expect(waited).resolves.toBeUndefined();
  });
});

describe('sans temps libre', () => {
  test('le travail reprend au tour suivant, et on peut y renoncer', () => {
    vi.useFakeTimers();
    const [kept, dropped] = [vi.fn(), vi.fn()];
    whenFree(kept);
    whenFree(dropped)();
    expect(kept).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(kept).toHaveBeenCalledOnce();
    expect(dropped).not.toHaveBeenCalled();
  });
});
