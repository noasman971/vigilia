import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CompanionRosary } from '../../companion/texts';
import { useRosaries } from '../../companion/use-texts';
import { MARIAN, MERCY } from '../../devotions/rosary-forms';
import { DECADES, type MysterySeries } from '../../devotions/rosary-steps';
import type { GravureName } from '../../gravures/gravure-names';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import type { SectionInk } from '../../theme/day-palette';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { CoverHeader, PAGE_MARGIN, ScrollPage, SectionTitle } from '../../ui/page';
import { PictureBand, PicturePair, PictureRow, PictureTile } from '../../ui/picture-cards';
import { Chips } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { selectMysteryPicture, SERIES_INKS } from './mystery-pictures';
import { listSeriesChoices, nameMystery, SERIES_NAMES } from './rosary-words';
import { useSeriesOfDay } from './use-series-of-day';

/** Écran « Chapelets » : le Rosaire du jour et la Miséricorde, chaque mystère, puis les autres chapelets. */
export function RosariesScreen() {
  const router = useRouter();
  const seriesOfDay = useSeriesOfDay();
  const [chosen, setChosen] = useState<MysterySeries | null>(null);
  const choices = listSeriesChoices(useSettings().settings.showLuminousMysteries);
  // Une série que le réglage vient d'ôter n'est plus choisie.
  const series = choices.find(({ value }) => value === chosen)?.value ?? seriesOfDay;
  const ground = useSectionGround(SERIES_INKS[series]);
  const cover = useSectionGround('azure');
  const { rosaries } = useRosaries();
  const mercy = rosaries.find(({ id }) => id === MERCY);
  const others = rosaries.filter(({ id }) => id !== MARIAN && id !== MERCY);
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader title="Chapelets" gravure="chapelet" ground={cover} />
      <RosaryOfDay series={seriesOfDay} onPress={() => router.navigate(`/chapelet?serie=${seriesOfDay}`)} />
      {mercy !== undefined && <MercyBand rosary={mercy} />}
      <SectionTitle>Prier un mystère</SectionTitle>
      <Chips label="Mystères" choices={choices} value={series} onChange={setChosen} />
      <PicturePair>
        {DECADES.map((decade) => (
          <PictureTile
            key={decade}
            gravure={selectMysteryPicture(series, decade)}
            ground={ground}
            title={nameMystery(series, decade)}
            isWide={decade === 1}
            isCaption
            onPress={() => router.navigate(`/chapelet?serie=${series}&mystere=${decade}`)}
          />
        ))}
      </PicturePair>
      {others.length > 0 && <SectionTitle>Autres chapelets</SectionTitle>}
      {others.map((rosary) => (
        <OtherRosary key={rosary.id} rosary={rosary} />
      ))}
    </ScrollPage>
  );
}

type RosaryCardProps = { readonly rosary: CompanionRosary };

/** Le chapelet de la Miséricorde, sous celui du jour. */
function MercyBand({ rosary: { id, title } }: RosaryCardProps) {
  const router = useRouter();
  return (
    <View style={styles.mercy}>
      <PictureBand
        gravure="m-resurrection"
        ground={useSectionGround('gold')}
        title={title}
        text="Cinq dizaines"
        onPress={() => router.navigate({ pathname: '/chapelet', params: { chapelet: id } })}
      />
    </View>
  );
}

const OTHER_PICTURES: Readonly<Record<string, readonly [GravureName, SectionInk]>> = {
  douleurs: ['m-crucifiement', 'purple'],
  michel: ['f-michel', 'red'],
};

function OtherRosary({ rosary: { id, title, detail } }: RosaryCardProps) {
  const router = useRouter();
  const [gravure, section] = OTHER_PICTURES[id] ?? ['chapelet', 'azure'];
  return (
    <PictureRow
      gravure={gravure}
      ground={useSectionGround(section)}
      title={title}
      text={detail}
      onPress={() => router.navigate({ pathname: '/chapelet', params: { chapelet: id } })}
    />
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
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  mercy: { marginTop: SPACE[3] },
  words: { flex: 1 },
  pill: { paddingHorizontal: SPACE[5], paddingVertical: SPACE[3], borderRadius: RADIUS.round },
});
