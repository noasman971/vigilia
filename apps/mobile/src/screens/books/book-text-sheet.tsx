import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LightCards } from '../../sheets/light-cards';
import { PrayerSizeLetters } from '../../sheets/prayer-size-letters';
import { ControlName, SettingSegments } from '../../sheets/setting-controls';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { BottomSheet } from '../../ui/bottom-sheet';

type BookTextSheetProps = { readonly visible: boolean; readonly onClose: () => void };

/** Réglages du texte d'un livre : ceux de l'app, sans ce qui ne vaut que pour la messe et l'office. */
export function BookTextSheet({ visible, onClose }: BookTextSheetProps) {
  return (
    <BottomSheet visible={visible} title="Réglages" variant="half" onClose={onClose}>
      <View style={styles.settings}>
        <Setting label="Taille du texte">
          <PrayerSizeLetters />
        </Setting>
        <Setting label="Interligne">
          <SettingSegments settingKey="leading" label="Interligne" />
        </Setting>
        <Setting label="Lumière">
          <LightCards />
        </Setting>
      </View>
    </BottomSheet>
  );
}

function Setting({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <ControlName type="small" family={FONT.text} tone="inkSoft">
        {label}
      </ControlName>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ settings: { gap: SPACE[4] }, setting: { gap: SPACE[2] } });
