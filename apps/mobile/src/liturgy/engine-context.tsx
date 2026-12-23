/** Moteur en cours pour les écrans : suit la base ouverte et les noms saisis dans les réglages. */
import { useContentState, type OpenContent } from '../content/content-context';
import type { AppSettings } from '../preferences/settings';
import { useSettings } from '../preferences/settings-context';
import { createAppEngine, selectEngineSettings, type AppEngine } from './engine';

type CurrentEngine = { readonly content: OpenContent; readonly names: string; readonly engine: AppEngine };

let current: CurrentEngine | null = null;

/** Un seul moteur pour toute l'app : ses résultats gardés servent d'un écran à l'autre. */
function getEngine(content: OpenContent, settings: AppSettings): AppEngine {
  const names = JSON.stringify([settings.popeName, settings.bishopName]);
  if (current === null || current.content !== content || current.names !== names) {
    const engine = createAppEngine(content.data, content.texts, selectEngineSettings(settings));
    current = { content, names, engine };
  }
  return current.engine;
}

/** Moteur en cours. À n'appeler que sous une base prête. */
export function useEngine(): AppEngine {
  const { state } = useContentState();
  const { settings } = useSettings();
  if (state.status !== 'ready') throw new Error('useEngine : la base de contenu n’est pas prête.');
  return getEngine(state.content, settings);
}
