import { useNavigation } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import type { MassPage } from './mass-page';
import { findRequestedBlock, type PlaceRequest } from './requested-place';

/** Ce que cet écran demande à son navigateur : ôter de l'adresse ce qui a servi. */
type PlaceNavigation = { setParams(params: { partie: undefined; ligne: undefined }): void };

/**
 * Suit l'endroit que l'adresse demande à une page déjà ouverte. Celui de son premier rendu ne compte pas : la
 * page s'y ouvre d'elle-même.
 *
 * Une demande ne sert qu'une fois, puis sort de l'adresse : la même peut revenir plus tard, et choisir une autre
 * messe du jour n'y ramène pas.
 */
export function useRequestedPlace(
  page: MassPage,
  request: PlaceRequest | null,
  goToBlock: (blockId: string) => void,
): void {
  const navigation = useNavigation<PlaceNavigation>();
  const [opening] = useState(request);
  const serve = useEffectEvent(() => {
    if (request === null) return;
    navigation.setParams({ partie: undefined, ligne: undefined });
    const blockId = request === opening ? null : findRequestedBlock(page, request);
    if (blockId !== null) goToBlock(blockId);
  });
  useEffect(() => serve(), [request]);
}
