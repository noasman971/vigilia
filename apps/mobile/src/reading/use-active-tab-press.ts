import { useNavigation } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

/** Ce que cet écran demande à son navigateur d'onglets. */
type TabNavigation = {
  isFocused(): boolean;
  addListener(type: 'tabPress', listener: () => void): () => void;
};

/** Appui sur l'onglet de l'écran déjà affiché. Le premier appui, qui l'ouvre, ne compte pas. */
export function useActiveTabPress(onPress: () => void): void {
  const navigation = useNavigation<TabNavigation>();
  const press = useEffectEvent(onPress);
  useEffect(
    () =>
      navigation.addListener('tabPress', () => {
        // Le routeur prévient avant de changer d'onglet : l'écran n'est pas encore affiché au premier appui.
        if (navigation.isFocused()) press();
      }),
    [navigation],
  );
}
