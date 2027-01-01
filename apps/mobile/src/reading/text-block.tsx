import { memo, type JSX } from 'react';
import { View } from 'react-native';
import { isSameContent } from './same-content';
import type { TextPressHandlers } from './use-text-press';

type TextBlockProps<B> = {
  readonly block: B;
  render(block: B): JSX.Element;
  /** Stable : un nouvel objet redessinerait les 300 blocs. */
  readonly press: TextPressHandlers;
};

/**
 * Un bloc, une vue, enfant directe du défilement : l'ancrage natif et les mesures ne voient que celles-là.
 * Quoi que rende `render`, le rang de la vue est celui du bloc.
 */
function PlainTextBlock<B>({ block, render, press }: TextBlockProps<B>) {
  return (
    <View {...press} collapsable={false}>
      {render(block)}
    </View>
  );
}

/** Un réglage refait tous les blocs, et presque tous à l'identique : ceux-là ne se redessinent pas. */
const isSameTextBlock = <B,>(one: TextBlockProps<B>, other: TextBlockProps<B>): boolean =>
  one.render === other.render && one.press === other.press && isSameContent(one.block, other.block);

/** Bloc d'une page de lecture, redessiné seulement quand ses mots, son style ou sa place changent. */
export const TextBlock = memo(PlainTextBlock, isSameTextBlock) as typeof PlainTextBlock;
