import { describe, expect, it } from 'vitest';
import {
  THREAD_TOP,
  computeMaxScroll,
  computeThreadTrace,
  findMarkIndex,
  interpolateLamp,
} from '../../src/reading/thread-trace.ts';

/** Calcul de la maquette C (`source-c/app.js`, l. 267-287), recopié pour comparer. */
function placeLampLikeMockup(tops: number[], H: number, C: number, bar: number, scroll: number): number {
  const max = Math.max(1, C - H);
  const n = tops.length;
  const a = 28;
  const b = Math.max(60, H - bar - 30);
  const mini = n > 1 ? Math.min(13, ((b - a) * 0.82) / (n - 1)) : 0;
  const reste = b - a - mini * Math.max(0, n - 1);
  let avant = 0;
  let y = a;
  const trace: [number, number][] = [[0, a]];
  tops.forEach((t, i) => {
    const f = Math.min(1, Math.max(avant, (t - H * 0.38) / max));
    y += reste * (f - avant) + (i ? mini : 0);
    avant = f;
    trace.push([f, y]);
  });
  trace.push([1, b]);
  const f = Math.min(1, Math.max(0, scroll / max));
  const k = Math.max(
    1,
    trace.findIndex(([g]) => g >= f),
  );
  const [f0, y0] = trace[k - 1]!;
  const [f1, y1] = trace[k]!;
  return f1 > f0 ? y0 + ((f - f0) / (f1 - f0)) * (y1 - y0) : y1;
}

/** Suite de nombres de 0 à 1, toujours la même. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

describe('le fil', () => {
  it('pose la lampe comme la maquette, et ne recule jamais, sur 2 000 pages tirées au hasard', () => {
    const random = createRandom(7);
    let worst = 0;
    for (let page = 0; page < 2000; page += 1) {
      const viewport = 500 + random() * 500;
      const content = viewport + random() * 60_000;
      const bottomBar = 60 + random() * 100;
      const count = 1 + Math.floor(random() * 30);
      const tops = Array.from({ length: count }, () => random() * content).sort((x, y) => x - y);
      const heights = { viewport, content, bottomBar };
      const trace = computeThreadTrace(tops, heights);
      for (let index = 0; index < 20; index += 1) {
        const scroll = random() * (content - viewport);
        const lamp = interpolateLamp(scroll / computeMaxScroll(heights), trace);
        const expected = placeLampLikeMockup(tops, viewport, content, bottomBar, scroll);
        worst = Math.max(worst, Math.abs(lamp - expected));
      }
      trace.positions.forEach((position, index) => {
        expect(position).toBeGreaterThanOrEqual((trace.positions[index - 1] ?? 0) - 1e-6);
      });
      const line = random() * content;
      const last = tops.findLastIndex((top) => top <= line);
      expect(findMarkIndex(line, tops)).toBe(Math.max(0, last));
    }
    expect(worst).toBeLessThan(1e-9);
  });

  it('tient dans un écran plus haut que le texte, et sans repère', () => {
    const trace = computeThreadTrace([], { viewport: 700, content: 300, bottomBar: 120 });
    expect(trace).toEqual({ fractions: [0, 1], positions: [THREAD_TOP, 550] });
    expect(interpolateLamp(0, trace)).toBe(THREAD_TOP);
    expect(interpolateLamp(2, trace)).toBe(550);
    expect(computeMaxScroll({ viewport: 700, content: 300 })).toBe(1);
  });

  it('écarte deux nœuds de parties voisines', () => {
    const trace = computeThreadTrace([0, 10, 20], { viewport: 700, content: 20_000, bottomBar: 120 });
    expect(trace.positions.slice(1, 4)).toEqual([28, 41, 54]);
  });
});
