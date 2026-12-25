import { useId, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { listTextSources } from './prayer-list';
import type { Prayer } from '../../devotions/prayer-catalogue';
import { StillThread } from '../../light/still-thread';
import { useTodayView } from '../../liturgy/use-today-view';
import { BackRim } from '../../navigation/back-rim';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { useSettings } from '../../preferences/settings-context';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { SourceSheet } from '../../sheets/source-sheet';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { SPACE, TARGET } from '../../theme/tokens';
import { AaMark } from '../../ui/aa-mark';
import { AppText } from '../../ui/app-text';
import { BelowStatusBar, Screen } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';

type PrayerFrameProps = {
  readonly title: string;
  /** Prières dont la page montre le texte : « Source » dit d'où il vient. Vide : pas de bouton. */
  readonly prayers: readonly Prayer[];
  readonly children: ReactNode;
};

/**
 * Page d'une prière : la colonne de lecture de la messe, sans repères ni barres qui s'effacent. Le bas porte
 * « Retour », « Source » et « Aa ».
 */
export function PrayerFrame({ title, prayers, children }: PrayerFrameProps) {
  const { day } = useTodayView();
  const { settings } = useSettings();
  const { paddingLeft, paddingRight, columnWidth, marginIn } = useReadingColumn();
  const [sheet, setSheet] = useState<'source' | 'text' | null>(null);
  const close = () => setSheet(null);
  useScreenAwake(settings.keepAwake, useId());
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={[styles.content, { paddingLeft, paddingRight }]}>
          <AppText type="mass" heading style={styles.title}>
            {title}
          </AppText>
          <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
            {children}
          </PrayerMetricsProvider>
        </ScrollView>
      </BelowStatusBar>
      <BackRim>
        <View style={styles.commands}>
          {prayers.length > 0 && (
            <Touchable
              accessibilityLabel={`Source : ${title}`}
              onPress={() => setSheet('source')}
              style={styles.command}
            >
              <AppText type="ui">Source</AppText>
            </Touchable>
          )}
          <Touchable
            accessibilityLabel="Aa, réglages de lecture"
            onPress={() => setSheet('text')}
            style={styles.command}
          >
            <AaMark />
          </Touchable>
        </View>
      </BackRim>
      <SourceSheet
        visible={sheet === 'source'}
        onClose={close}
        sources={listTextSources(prayers)}
        title={title}
      />
      <TextSettingsSheet visible={sheet === 'text'} onClose={close} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACE[10], paddingBottom: SPACE[12] },
  title: { marginBottom: SPACE[4] },
  commands: { flexDirection: 'row', alignItems: 'center' },
  command: { alignItems: 'center', minHeight: TARGET.large, paddingHorizontal: SPACE[4] },
});
