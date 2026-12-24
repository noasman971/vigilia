import type { TextLookup } from '@vigilia/content-reader';
import { useEffect, useMemo, useState } from 'react';
import { useContentState } from '../../content/content-context';
import type { AppEngine } from '../../liturgy/engine';
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { useSettings } from '../../preferences/settings-context';
import type { OrdinaryIndex } from '../../search/ordinary';
import { findFollowedMassNumber } from '../mass/followed-mass';
import { findTodayMass, prepareOrdinary, type TodayMass } from './prepare-ordinary';

type KnownOrdinary = {
  readonly engine: AppEngine;
  readonly mass: TodayMass;
  readonly index: OrdinaryIndex;
};

/** Prières déjà prêtes : revenir à la recherche le même jour ne les refait pas. */
let known: KnownOrdinary | null = null;

/**
 * Prières de l'ordinaire à chercher ; `null` tant qu'elles se préparent. Une autre base ou d'autres noms du
 * pape et de l'évêque donnent un autre moteur : elles se refont, comme au changement de jour ou, un jour à
 * plusieurs messes, de la messe suivie.
 */
export function useOrdinary(): OrdinaryIndex | null {
  const engine = useEngine();
  const today = useToday();
  // La recherche couvre l'écran de la messe : la messe suivie ne change pas sous elle.
  const mass = useMemo(() => findTodayMass(engine, today, findFollowedMassNumber(today)), [engine, today]);
  const { state } = useContentState();
  const { popeName, bishopName } = useSettings().settings;
  const texts: TextLookup | null = state.status === 'ready' ? state.content.texts : null;
  const [prepared, setPrepared] = useState(known);
  const isPrepared =
    prepared?.engine === engine &&
    prepared.mass.today === mass.today &&
    prepared.mass.massNumber === mass.massNumber;

  useEffect(() => {
    if (isPrepared || texts === null) return undefined;
    const signal = { aborted: false };
    const names = { pope: popeName.ablative, bishop: bishopName.ablative };
    void prepareOrdinary({ engine, texts, names }, mass, signal)
      // Sans l'ordinaire, les autres textes se cherchent encore.
      .catch((): OrdinaryIndex => [])
      .then((index) => {
        if (index === null || signal.aborted) return;
        known = { engine, mass, index };
        setPrepared(known);
      });
    return () => {
      signal.aborted = true;
    };
  }, [isPrepared, engine, texts, mass, popeName, bishopName]);
  return isPrepared ? prepared.index : null;
}
