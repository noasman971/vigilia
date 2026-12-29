/** Dernier onglet ouvert : un écran posé par-dessus le garde allumé. En mémoire seulement. */
import { HIDDEN_TABS, TABS, type Tab } from './tabs.ts';

let last: Tab['name'] = 'today';

export function noteTabPath(pathname: string): void {
  const hidden = HIDDEN_TABS.find(({ path }) => path === pathname);
  const tab = TABS.find(({ path, name }) => path === pathname || name === hidden?.parent);
  if (tab !== undefined) last = tab.name;
}

export const readLastTab = (): Tab['name'] => last;
