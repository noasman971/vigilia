import { useEffect } from 'react';
import { readMassWords } from '../../companion/mass-words';
import type { OpenContent } from '../../content/content-context';
import { prepareWhenFree } from '../../device/free-time';
import { useLibrary } from '../../library/library-context';
import { useEngine } from '../../liturgy/engine-context';
import { askForDay, followMass } from './mass-request';
import { prepareMass } from './prepared-mass';
import { useMassSettings } from './use-mass-settings';

const NO_REQUEST = { date: null, massNumber: null } as const;

type ShownDays = { readonly content: OpenContent; readonly today: string; readonly chosen: string };

/** Prépare la messe du jour que montre l'accueil, tant que le téléphone est libre : l'onglet Messe s'ouvre alors aussitôt. */
export function useMassAhead({ content, today, chosen }: ShownDays): void {
  const engine = useEngine();
  const library = useLibrary();
  const settings = useMassSettings();
  useEffect(() => {
    const followed = followMass(null, askForDay(NO_REQUEST, { today, chosen }), today);
    function* prepare() {
      yield* prepareMass({ engine, data: content.data, texts: content.texts }, followed, settings);
      yield;
      // Le français de l'année, un long texte : lu une fois, puis gardé avec la bibliothèque.
      readMassWords(library);
    }
    return prepareWhenFree(prepare());
  }, [engine, library, settings, content, today, chosen]);
}
