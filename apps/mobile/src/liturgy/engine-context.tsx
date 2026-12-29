/** Moteur en cours pour les écrans : suit la base ouverte, et les noms du pape et de l'évêque. */
import { useContentState, type OpenContent } from '../content/content-context';
import type { CanonPeople } from '../dioceses/canon-people';
import { useCanonPeople } from '../dioceses/use-canon-people';
import { createAppEngine, selectEngineSettings, type AppEngine } from './engine';

type CurrentEngine = { readonly content: OpenContent; readonly names: string; readonly engine: AppEngine };

let current: CurrentEngine | null = null;

/** Un seul moteur pour toute l'app : ses résultats gardés servent d'un écran à l'autre. */
function getEngine(content: OpenContent, people: CanonPeople): AppEngine {
  const names = JSON.stringify([people.popeName, people.bishopName]);
  if (current === null || current.content !== content || current.names !== names) {
    const engine = createAppEngine(content.data, content.texts, selectEngineSettings(people));
    current = { content, names, engine };
  }
  return current.engine;
}

/** Moteur en cours. À n'appeler que sous une base prête. */
export function useEngine(): AppEngine {
  const { state } = useContentState();
  const people = useCanonPeople();
  if (state.status !== 'ready') throw new Error('useEngine : la base de contenu n’est pas prête.');
  return getEngine(state.content, people);
}
