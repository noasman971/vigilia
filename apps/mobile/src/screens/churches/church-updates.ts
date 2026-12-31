/** Heures reçues depuis un relevé : relues une fois, demandées en arrière-plan, montrées dès qu'elles arrivent. */
import { useEffect, useSyncExternalStore } from 'react';
import type { Library } from '../../library/library-types';
import { readWallMoment } from '../../reminders/wall-time';
import { askTimes } from './times-port';

type UpdateSource<Document, Update> = {
  /** Texte de la bibliothèque que ces heures complètent. */
  readonly name: string;
  /** Heures déjà gardées sur le téléphone. */
  readonly readKept: (document: Document) => Update | null;
  readonly fetch: (request: {
    readonly document: Document;
    readonly kept: Update | null;
    readonly today: string;
    readonly ask: (address: string) => Promise<string | null>;
  }) => Promise<Update | null>;
  readonly keep: (update: Update) => void;
};

/** Ce qu'il faut pour suivre un relevé : ses heures reçues, et de quoi les demander. */
export function followTimes<Document, Update extends { readonly asked: string }>(
  source: UpdateSource<Document, Update>,
) {
  type Opened = { readonly library: Library; readonly update: Update | null };
  let opened: Opened | null = null;
  /** Demande en cours : la suivante l'attend, et part de ce qu'elle a gardé. */
  let asking: Promise<void> = Promise.resolve();
  /** Dernier jour où la demande est allée au bout : vaut même si le téléphone n'a pas pu garder la réponse. */
  let lastAsked = '';
  const listeners = new Set<() => void>();

  const readRelease = (library: Library) => library.readDocument(source.name) as Document | null;
  /** Heures gardées pour cette bibliothèque ; relues une seule fois. */
  const readUpdate = (library: Library | null): Update | null => {
    if (library === null) return null;
    if (opened?.library !== library) {
      const release = readRelease(library);
      opened = { library, update: release === null ? null : source.readKept(release) };
    }
    return opened.update;
  };
  const publish = (next: Opened): void => {
    opened = next;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };

  /** Demande ce qui a changé, garde la réponse et la montre. Sans réseau, rien ne change et rien ne se dit. */
  const refresh = async (library: Library, signal: AbortSignal): Promise<void> => {
    const document = readRelease(library);
    if (document === null || signal.aborted) return;
    // Relu à chaque ouverture : « Effacer mes données » a pu l'ôter depuis.
    const kept = source.readKept(document);
    if (kept === null && readUpdate(library) !== null) publish({ library, update: null });
    const today = readWallMoment(new Date()).date;
    if (lastAsked === today) return;
    const update = await source.fetch({ document, kept, today, ask: (address) => askTimes(address, signal) });
    if (update === null) return;
    lastAsked = update.asked;
    source.keep(update);
    publish({ library, update });
  };

  return {
    /** Heures reçues depuis le relevé ; `null` : aucune. */
    useUpdate: (library: Library | null): Update | null =>
      useSyncExternalStore(subscribe, () => readUpdate(library)),
    /** Met les heures à jour en arrière-plan, une fois par jour ; quitter l'écran l'arrête, revenir la reprend. */
    useRefresh: (library: Library | null): void =>
      useEffect(() => {
        if (library === null) return;
        const leaving = new AbortController();
        asking = asking.catch(() => undefined).then(() => refresh(library, leaving.signal));
        return () => leaving.abort();
      }, [library]),
  };
}
