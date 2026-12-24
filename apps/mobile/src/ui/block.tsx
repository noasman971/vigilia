import { View, type ViewProps, type ViewStyle } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE } from '../theme/tokens';

/** `blockLit` : ce que la lampe éclaire d'abord, feuille ou action principale. */
export type BlockTone = 'block' | 'blockLit';

/**
 * Forme d'un bloc : posé contre le bord de l'écran, il laisse au fil sa marge et n'a qu'un grand coin rond,
 * du côté du fil. Tout se retourne en main gauche. À part, pour un bloc qui se touche.
 */
export function useBlockShape(tone: BlockTone): ViewStyle {
  const { colors, margins } = useAppTheme();
  const { settings } = useSettings();
  const side: ViewStyle =
    settings.hand === 'left'
      ? {
          marginRight: margins.rail,
          borderTopRightRadius: RADIUS.large,
          borderBottomRightRadius: RADIUS.small,
        }
      : { marginLeft: margins.rail, borderTopLeftRadius: RADIUS.large, borderBottomLeftRadius: RADIUS.small };
  return { ...side, backgroundColor: colors[tone] };
}

/** Bloc de contenu : groupe de réglages, encart, jour choisi. */
export function Block({ tone, style, ...rest }: ViewProps & { readonly tone: BlockTone }) {
  const { margins } = useAppTheme();
  const shape = useBlockShape(tone);
  const padding = { paddingHorizontal: margins.margin, paddingVertical: SPACE[5] };
  return <View {...rest} style={[shape, padding, style]} />;
}
