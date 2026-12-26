import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLightCandle, useFavourite } from '../../personal/use-personal';
import type { Favourite } from '../../personal/personal';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { AaMark } from '../../ui/aa-mark';
import { PageHeader, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import type { PrayerPicture } from './prayer-gravures';

type PrayerFrameProps = {
  readonly title: string;
  readonly picture: PrayerPicture;
  /** Ce que le cœur garde ; sans lui, pas de cœur. */
  readonly favourite?: Favourite;
  /** Sous la gravure, sur toute la largeur : un choix entre deux textes. */
  readonly choice?: ReactNode;
  readonly children: ReactNode;
};

/** Page d'une prière : « Aa » et le cœur en haut, une gravure, puis la colonne de lecture de la messe. */
export function PrayerFrame({ title, picture, favourite, choice, children }: PrayerFrameProps) {
  const { settings } = useSettings();
  const { paddingLeft, paddingRight, columnWidth, marginIn } = useReadingColumn();
  const { ink } = useSectionGround(picture.section);
  const [isSheetOpen, setSheetOpen] = useState(false);
  useScreenAwake(settings.keepAwake, useId());
  useLightCandle();
  const header = (
    <PageHeader title={title}>
      <Touchable
        accessibilityLabel="Aa, réglages de lecture"
        onPress={() => setSheetOpen(true)}
        style={styles.textSettings}
      >
        <AaMark />
      </Touchable>
      {favourite !== undefined && <HeartButton favourite={favourite} />}
    </PageHeader>
  );
  return (
    <>
      <ScrollPage bottom="alone" header={header}>
        {settings.showEngravings && <PictureFigure gravure={picture.gravure} ink={ink} />}
        {choice}
        <View style={[styles.column, { paddingLeft, paddingRight }]}>
          <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
            {children}
          </PrayerMetricsProvider>
        </View>
      </ScrollPage>
      <TextSettingsSheet visible={isSheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}

function HeartButton({ favourite }: { readonly favourite: Favourite }) {
  const { isKept, toggle } = useFavourite(favourite);
  return <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />;
}

const styles = StyleSheet.create({
  column: { paddingTop: SPACE[2] },
  textSettings: { alignItems: 'center', minWidth: TARGET.normal, borderRadius: RADIUS.round },
});
