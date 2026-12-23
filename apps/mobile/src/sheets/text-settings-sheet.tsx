import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { TYPE } from '../theme/typography';
import { BottomSheet } from '../ui/bottom-sheet';
import { SwitchRow } from '../ui/switch-row';
import { RUBRIC_WORDS } from './setting-choices';
import { ControlName, PrayerSizeStepper, SettingSegments } from './setting-controls';

/** Colonne des noms, en lettres (`em`) du texte de l'interface : « Interligne » y tient. */
const LABEL_WIDTH_EM = 4.7;

export type TextSettingsSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
};

/**
 * Panneau « Aa » : réglages de lecture, dans la moitié basse. Chaque touche change tout de suite le texte,
 * qui reste visible au-dessus.
 */
export function TextSettingsSheet({ visible, onClose }: TextSettingsSheetProps) {
  const { settings, updateSettings } = useSettings();
  return (
    <BottomSheet visible={visible} title="Réglages de lecture" variant="half" onClose={onClose}>
      <View style={styles.rows}>
        <SettingLine label="Taille">
          <PrayerSizeStepper />
        </SettingLine>
        <SettingLine label="Interligne">
          <SettingSegments settingKey="leading" label="Interligne" isCompact />
        </SettingLine>
        <SettingLine label="Langue">
          <SettingSegments settingKey="language" label="Langue" isCompact />
        </SettingLine>
        <SettingLine label="Lumière">
          <SettingSegments settingKey="theme" label="Thème" isCompact />
        </SettingLine>
        <SwitchRow
          label="Rubriques"
          value={settings.showRubrics}
          onChange={(showRubrics) => updateSettings({ showRubrics })}
          {...RUBRIC_WORDS}
        />
      </View>
    </BottomSheet>
  );
}

/** Un nom et sa commande, côte à côte ; l'un sous l'autre si la place manque. */
function SettingLine({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  const { shape } = useAppTheme();
  const isStacked = shape.isNarrow || shape.hasSmallMargins;
  const width = LABEL_WIDTH_EM * TYPE.ui.size * shape.fontScale;
  return (
    <View style={isStacked ? styles.stacked : styles.line}>
      <ControlName type="ui" style={isStacked ? undefined : { width }}>
        {label}
      </ControlName>
      <View style={isStacked ? undefined : styles.control}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[2] },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  stacked: { gap: SPACE[1] },
  control: { flex: 1 },
});
