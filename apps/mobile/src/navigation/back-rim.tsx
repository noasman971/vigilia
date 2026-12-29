import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSideBleed } from '../layout/use-side-bleed';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE, TARGET } from '../theme/tokens';
import { AppText } from '../ui/app-text';
import { Icon } from '../ui/icon';
import { Touchable } from '../ui/touchable';
import { useGoBack } from './use-go-back';

/**
 * Barre du bas d'un écran sans onglet (calendrier, réglages, recherche) : « Retour » sous le pouce, puis
 * les commandes de l'écran. Dernier enfant de l'écran : elle prend sa place, sans rien couvrir.
 */
export function BackRim({ children }: { readonly children?: ReactNode }) {
  const { colors } = useAppTheme();
  const { settings } = useSettings();
  const { bottom } = useSafeAreaInsets();
  const bleed = useSideBleed();
  const goBack = useGoBack();
  const side = settings.hand === 'left' && styles.mirrored;
  const colorsOfRim = { backgroundColor: colors.background, borderColor: colors.hairline };
  return (
    <View style={[styles.rim, side, colorsOfRim, bleed, { paddingBottom: bottom }]}>
      <Touchable onPress={goBack} style={styles.back}>
        <Icon name="arrowLeft" />
        <AppText type="label">Retour</AppText>
      </Touchable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  rim: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: STROKE.hair,
  },
  mirrored: { flexDirection: 'row-reverse' },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    minHeight: TARGET.large,
    paddingLeft: SPACE[3],
    paddingRight: SPACE[4],
  },
});
