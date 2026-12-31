import { expect, it } from 'vitest';
import { isAllowed, readRobots } from '../src/robots.ts';

const AGENT = 'VigiliaHoraires';
const COMMON = 'User-agent: *\nDisallow: /prive\nAllow: /prive/horaires\nCrawl-delay: 20';

it('la règle la plus longue l’emporte', () => {
  const robots = readRobots(COMMON, AGENT);
  expect(isAllowed(robots, '/prive/x')).toBe(false);
  expect(isAllowed(robots, '/prive/horaires')).toBe(true);
  expect(robots.delay).toBe(20);
});

it('les règles écrites pour l’outil remplacent les autres', () => {
  const robots = readRobots(`${COMMON}\n\nUser-agent: ${AGENT}\nDisallow: /non$`, AGENT);
  expect(isAllowed(robots, '/prive')).toBe(true);
  expect(isAllowed(robots, '/non')).toBe(false);
  expect(isAllowed(robots, '/non/oui')).toBe(true);
});

it('un site fermé est fermé', () => {
  expect(isAllowed(readRobots('User-agent: *\nDisallow: /', AGENT), '/')).toBe(false);
});
