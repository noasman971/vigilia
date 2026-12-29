import { useEffect, useSyncExternalStore } from 'react';
import type { ConfessioDocument } from '../../churches/church-types';
import {
  fetchUpdate,
  keepUpdate,
  readKeptUpdate,
  type ConfessioUpdate,
} from '../../churches/confessio-update';
import type { Library } from '../../library/library-types';
import { preferences } from '../../preferences/store';
import { readWallMoment } from '../../reminders/wall-time';
import { askConfessio } from './confessio-port';

type Opened = { readonly library: Library; readonly update: ConfessioUpdate | null };

let opened: Opened | null = null;
/** Demande en cours : la suivante l'attend, et part de ce qu'elle a gardé. */
let asking: Promise<void> = Promise.resolve();
/** Dernier jour où la demande est allée au bout : vaut même si le téléphone n'a pas pu garder la réponse. */
let lastAsked = '';
const listeners = new Set<() => void>();

const readRelease = (library: Library) =>
  library.readDocument('churches/confessio') as ConfessioDocument | null;

/** Horaires gardés pour cette bibliothèque ; relus une seule fois. */
function readUpdate(library: Library | null): ConfessioUpdate | null {
  if (library === null) return null;
  if (opened?.library !== library) {
    const release = readRelease(library);
    opened = { library, update: release === null ? null : readKeptUpdate(preferences, release) };
  }
  return opened.update;
}

function publish(next: Opened): void {
  opened = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Horaires de Confessio reçus depuis le relevé ; `null` : aucun. */
export const useConfessioUpdate = (library: Library | null): ConfessioUpdate | null =>
  useSyncExternalStore(subscribe, () => readUpdate(library));

/** Demande ce qui a changé, garde la réponse et la montre. Sans réseau, rien ne change et rien ne se dit. */
async function refresh(library: Library, signal: AbortSignal): Promise<void> {
  const document = readRelease(library);
  if (document === null || signal.aborted) return;
  // Relu à chaque ouverture : « Effacer mes données » a pu l'ôter depuis.
  const kept = readKeptUpdate(preferences, document);
  if (kept === null && readUpdate(library) !== null) publish({ library, update: null });
  const today = readWallMoment(new Date()).date;
  if (lastAsked === today) return;
  const ask = (address: string) => askConfessio(address, signal);
  const update = await fetchUpdate({ document, kept, today, ask });
  if (update === null) return;
  lastAsked = update.asked;
  keepUpdate(preferences, update);
  publish({ library, update });
}

/** Met les horaires à jour en arrière-plan, une fois par jour ; quitter l'écran l'arrête, revenir la reprend. */
export function useConfessioRefresh(library: Library | null): void {
  useEffect(() => {
    if (library === null) return;
    const leaving = new AbortController();
    asking = asking.catch(() => undefined).then(() => refresh(library, leaving.signal));
    return () => leaving.abort();
  }, [library]);
}
