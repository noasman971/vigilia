import { StyleSheet, View } from 'react-native';
import { Engraving } from '../../gravures/engraving';
import type { GravureName } from '../../gravures/gravure-names';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, STROKE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { Icon } from '../../ui/icon';
import { findPortrait, placePortrait } from './portraits';

type PortraitViewProps = { readonly gravure: GravureName; readonly size: number };

/** Image de profil, dans un rond, à l'encre bleue. Dans « Église », une silhouette. */
export function PortraitView({ gravure, size }: PortraitViewProps) {
  const { name, colors } = useAppTheme();
  const { ink } = useSectionGround('azure');
  const isChurch = name === 'church';
  const place = placePortrait(findPortrait(gravure), size - 2 * STROKE.medium);
  return (
    <View
      style={[
        styles.round,
        { width: size, height: size },
        { backgroundColor: isChurch ? colors.block : colors.paper },
        { borderColor: isChurch ? colors.hairline : ink },
      ]}
    >
      {isChurch ? (
        <Icon name="person" size={size / 2} />
      ) : (
        <Engraving name={gravure} ink={ink} style={[styles.picture, place]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  round: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.round,
    overflow: 'hidden',
  },
  picture: { position: 'absolute' },
});
