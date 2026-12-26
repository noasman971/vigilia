import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DECADES, type MysterySeries } from '../../devotions/rosary-steps';
import { useLibrary } from '../../library/library-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { CoverHeader, PAGE_MARGIN, ScrollPage, SectionTitle } from '../../ui/page';
import { PictureBand, PicturePair, PictureTile } from '../../ui/picture-cards';
import { Chips } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import { describeMystery, MERCY_NAME, nameMystery, SERIES_CHOICES, SERIES_NAMES } from './rosary-words';
import { useSeriesOfDay } from './use-rosary';

/** Écran « Chapelets » : celui d'aujourd'hui, celui de la Miséricorde si l'app en a le texte, puis chaque mystère. */
export function RosariesScreen() {
  const router = useRouter();
  const seriesOfDay = useSeriesOfDay();
  const [chosen, setChosen] = useState<MysterySeries | null>(null);
  const series = chosen ?? seriesOfDay;
  const ground = useSectionGround(SERIES_INKS[series]);
  const cover = useSectionGround('azure');
  const mercyGround = useSectionGround('gold');
  const hasMercy = (useLibrary()?.rosary ?? null) !== null;
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader title="Chapelets" gravure="chapelet" ground={cover} />
      <RosaryOfDay series={seriesOfDay} onPress={() => router.navigate(`/chapelet?serie=${seriesOfDay}`)} />
      {hasMercy && (
        <View style={styles.mercy}>
          <PictureBand
            gravure="m-resurrection"
            ground={mercyGround}
            title={MERCY_NAME}
            text="Cinq dizaines"
            onPress={() => router.navigate('/chapelet?forme=mercy')}
          />
        </View>
      )}
      <SectionTitle>Prier un mystère</SectionTitle>
      <Chips label="Mystères" choices={SERIES_CHOICES} value={series} onChange={setChosen} />
      <PicturePair>
        {DECADES.map((decade) => (
          <PictureTile
            key={decade}
            gravure={selectMysteryPicture(series, decade)}
            ground={ground}
            title={nameMystery(series, decade)}
            text={describeMystery(series, decade)}
            isWide={decade === 1}
            onPress={() => router.navigate(`/chapelet?serie=${series}&mystere=${decade}`)}
          />
        ))}
      </PicturePair>
    </ScrollPage>
  );
}

type RosaryOfDayProps = { readonly series: MysterySeries; readonly onPress: () => void };

/** Carte noire « Le chapelet d'aujourd'hui ». */
function RosaryOfDay({ series, onPress }: RosaryOfDayProps) {
  const { shape } = useAppTheme();
  const { ground, onGround, pill } = useSectionGround('black');
  const color = { color: onGround };
  return (
    <Touchable
      onPress={onPress}
      style={[styles.card, shape.isNarrow && styles.stacked, { backgroundColor: ground }]}
    >
      <View style={!shape.isNarrow && styles.words}>
        <AppText type="small" family={FONT.text} style={color}>
          Le chapelet d’aujourd’hui
        </AppText>
        <AppText type="block" style={color}>
          {SERIES_NAMES[series]}
        </AppText>
        <AppText type="small" family={FONT.text} style={color}>
          Cinq dizaines
        </AppText>
      </View>
      <View style={[styles.pill, { backgroundColor: pill.ground }]}>
        <AppText type="label" style={{ color: pill.ink }}>
          Prier
        </AppText>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[3],
    marginHorizontal: PAGE_MARGIN,
    marginTop: SPACE[4],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderRadius: RADIUS.card,
  },
  mercy: { marginTop: SPACE[3] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { flex: 1 },
  pill: { paddingHorizontal: SPACE[5], paddingVertical: SPACE[3], borderRadius: RADIUS.round },
});
