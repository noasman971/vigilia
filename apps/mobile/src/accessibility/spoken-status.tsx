import { useEffect, useRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { announce, HAS_LIVE_REGIONS } from './announce';
import { selectAnnouncement } from './select-announcement';

type SpokenStatusProps = Omit<ViewProps, 'collapsable' | 'accessibilityLiveRegion'> & {
  /** Phrase à dire quand elle change ; `null` tant qu'il n'y en a pas. */
  readonly sentence: string | null;
  /** Vrai : elle se dit aussi en arrivant avec son écran (un échec). Sinon, elle se tait au premier rendu. */
  readonly isNews?: boolean;
};

/**
 * Zone d'une phrase d'état : résultat, échec, étape. Le lecteur d'écran la dit sans quitter sa place. La poser
 * avant sa phrase, et l'y laisser : c'est le changement qui s'entend. N'y mettre aucun bouton : Android relit
 * toute la zone.
 */
export function SpokenStatus({ sentence, isNews = false, ...rest }: SpokenStatusProps) {
  const previous = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const words = selectAnnouncement({
      ...{ previous: previous.current, sentence, isNews },
      hasLiveRegions: HAS_LIVE_REGIONS,
    });
    previous.current = sentence;
    if (words !== null) announce(words);
  }, [sentence, isNews]);
  // `collapsable` : sans lui, React Native n'installe pas une vue qui ne dessine rien, et la zone n'existe pas.
  return <View {...rest} collapsable={false} accessibilityLiveRegion="polite" />;
}
