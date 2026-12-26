import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ControlName, PrayerSizeStepper, SettingSegments } from '../../sheets/setting-controls';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';

type BibleOptionsSheetProps = {
  readonly visible: boolean;
  readonly onKeptVerses: () => void;
  readonly onClose: () => void;
};

/** Feuille « Options » : taille, interligne et lumière, les réglages de toute l'app, et les versets gardés. */
export function BibleOptionsSheet({ visible, onKeptVerses, onClose }: BibleOptionsSheetProps) {
  return (
    <BottomSheet visible={visible} title="Options" variant="tall" onClose={onClose}>
      <View style={styles.rows}>
        <Setting label="Taille du texte">
          <PrayerSizeStepper />
        </Setting>
        <Setting label="Interligne">
          <SettingSegments settingKey="leading" label="Interligne" />
        </Setting>
        <Setting label="Lumière">
          <SettingSegments settingKey="theme" label="Thème" />
        </Setting>
        <Touchable onPress={onKeptVerses} style={styles.kept}>
          <Icon name="bookmark" />
          <AppText type="label" style={styles.keptLabel}>
            Mes versets
          </AppText>
          <Icon name="right" size={20} />
        </Touchable>
      </View>
    </BottomSheet>
  );
}

function Setting({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <ControlName type="label">{label}</ControlName>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[4] },
  setting: { gap: SPACE[2] },
  kept: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[3] },
  keptLabel: { flexGrow: 1, flexShrink: 1 },
});
