import { ScrollView, StyleSheet, View } from 'react-native';
import { MYSTERY_SERIES, type MysterySeries } from '../../devotions/rosary-steps';
import { StillThread } from '../../light/still-thread';
import { useTodayView } from '../../liturgy/use-today-view';
import { BackRim } from '../../navigation/back-rim';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { useBlockShape } from '../../ui/block';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { MYSTERIES_NOTE, SERIES_NAMES } from './rosary-words';

/** Hauteur d'un bloc, au moins : il se touche sans viser. */
const BLOCK_HEIGHT = 92;

type SeriesChoiceProps = { readonly onChoose: (series: MysterySeries) => void };

/** Ouverture du chapelet : les trois séries. Aucune n'est proposée d'après le jour, faute de source. */
export function SeriesChoice({ onChoose }: SeriesChoiceProps) {
  const { day } = useTodayView();
  const sides = useThreadMargins();
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={styles.content}>
          <ScreenTitle>Chapelet</ScreenTitle>
          <View style={styles.blocks}>
            {MYSTERY_SERIES.map((series, index) => (
              <SeriesBlock
                key={series}
                name={SERIES_NAMES[series]}
                isFirst={index === 0}
                onPress={() => onChoose(series)}
              />
            ))}
          </View>
          <AppText type="small" tone="inkSoft" style={[sides, styles.note]}>
            {MYSTERIES_NOTE}
          </AppText>
        </ScrollView>
      </BelowStatusBar>
      <BackRim />
    </Screen>
  );
}

type SeriesBlockProps = {
  readonly name: string;
  readonly isFirst: boolean;
  readonly onPress: () => void;
};

function SeriesBlock({ name, isFirst, onPress }: SeriesBlockProps) {
  const { margins } = useAppTheme();
  const { settings } = useSettings();
  const shape = useBlockShape('block');
  const smallCorner =
    settings.hand === 'left' ? { borderTopRightRadius: RADIUS.small } : { borderTopLeftRadius: RADIUS.small };
  return (
    <Touchable
      onPress={onPress}
      style={[shape, !isFirst && smallCorner, styles.block, { paddingHorizontal: margins.margin }]}
    >
      <AppText type="block">{name}</AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: SPACE[6] },
  blocks: { gap: SPACE[1] },
  block: { minHeight: BLOCK_HEIGHT, justifyContent: 'flex-end', paddingVertical: SPACE[3] },
  note: { paddingTop: SPACE[4] },
});
