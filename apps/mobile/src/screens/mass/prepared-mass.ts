/**
 * Dernière messe préparée. L'accueil prépare celle du jour pendant que le téléphone est libre, et l'onglet la trouve prête :
 * c'est l'écran qu'on ouvre le plus, et celui dont le premier calcul est le plus long.
 */
import { describeDay } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { readMassContent, type MassContent, type MassSources } from './mass-content.ts';
import type { MassPageSettings } from './mass-page.ts';
import { selectMass, type FollowedMass } from './mass-request.ts';

type PreparedMass = { readonly engine: AppEngine; readonly key: string; readonly content: MassContent };

let last: PreparedMass | null = null;

/** Un autre pape, un autre évêque ou une autre base donnent un autre moteur. */
const writeKey = ({ date, massNumber, isToday }: FollowedMass, settings: MassPageSettings): string =>
  JSON.stringify([date, massNumber, isToday, settings]);

/** Messe suivie, préparée une seule fois. Une panne ne se garde pas : la demande suivante réessaie. */
export function getMassContent(
  sources: MassSources,
  followed: FollowedMass,
  settings: MassPageSettings,
): MassContent {
  const { engine } = sources;
  const key = writeKey(followed, settings);
  if (last?.engine === engine && last.key === key) return last.content;
  const content = readMassContent(sources, followed, settings);
  if (content.status === 'ready') last = { engine, key, content };
  return content;
}

/** La même, un calcul à la fois : entre deux, un geste passe. */
export function* prepareMass(
  sources: MassSources,
  followed: FollowedMass,
  settings: MassPageSettings,
): Generator<void, void> {
  const { engine, data } = sources;
  const mass = selectMass(describeDay(engine, data, followed.date), followed.massNumber);
  if (mass === null) return;
  yield;
  engine.mass(followed.date, mass.massNumber);
  yield;
  engine.ordinary(followed.date, mass.massNumber);
  yield;
  getMassContent(sources, followed, settings);
}
