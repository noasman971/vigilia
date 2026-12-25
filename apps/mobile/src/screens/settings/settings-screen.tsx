import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import { StillThread } from '../../light/still-thread';
import { useTodayView } from '../../liturgy/use-today-view';
import { BackRim } from '../../navigation/back-rim';
import { readContentFacts } from '../../sheets/text-provenance';
import { TextSettingsSheet } from '../../sheets/text-settings-sheet';
import { SPACE, TARGET } from '../../theme/tokens';
import { AaMark } from '../../ui/aa-mark';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { BelowStatusBar, Screen, ScreenTitle } from '../../ui/screen';
import { Touchable } from '../../ui/touchable';
import { AboutGroup } from './about-group';
import { CanonNamesGroup } from './canon-names-group';
import { MyDataGroup } from './my-data-group';
import { NO_FRENCH_NOTE, SETTING_GROUPS } from './setting-groups';
import { SettingLine } from './setting-line';
import { SettingsBlock } from './settings-block';

/** Écran Réglages : un bloc par groupe, chaque réglage écrit son état en toutes lettres. */
export function SettingsScreen() {
  const [isReadingSheetOpen, setReadingSheetOpen] = useState(false);
  // Effacer ou restaurer remonte le groupe des noms : ses champs repartent des réglages, pas de ce qui était tapé.
  const [replacedCount, setReplacedCount] = useState(0);
  const { state } = useContentState();
  const { day } = useTodayView();
  const hasFrench = state.status === 'ready' && readContentFacts(state.content.rows).hasFrench;
  return (
    <Screen>
      <KeyboardRoom>
        <View style={styles.fill}>
          <StillThread color={day?.color?.color ?? null} />
          <BelowStatusBar>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <ScreenTitle>Réglages</ScreenTitle>
              {SETTING_GROUPS.map((group) => (
                <SettingsBlock key={group.title} title={group.title}>
                  {group.fields.map((field) => (
                    <SettingLine
                      key={field.key}
                      field={field}
                      note={field.key === 'language' && !hasFrench ? NO_FRENCH_NOTE : undefined}
                    />
                  ))}
                </SettingsBlock>
              ))}
              <CanonNamesGroup key={replacedCount} />
              <MyDataGroup onReplaced={() => setReplacedCount((count) => count + 1)} />
              <AboutGroup />
            </ScrollView>
          </BelowStatusBar>
        </View>
        <BackRim>
          <Touchable
            accessibilityLabel="Aa, réglages de lecture"
            onPress={() => setReadingSheetOpen(true)}
            style={styles.reading}
          >
            <AppText type="ui">Lecture</AppText>
            <AaMark />
          </Touchable>
        </BackRim>
      </KeyboardRoom>
      <TextSettingsSheet visible={isReadingSheetOpen} onClose={() => setReadingSheetOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: SPACE[2], paddingBottom: SPACE[6] },
  reading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    minHeight: TARGET.large,
    paddingHorizontal: SPACE[4],
  },
});
