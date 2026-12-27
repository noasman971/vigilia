import { StyleSheet, View } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { LightCards } from '../../sheets/light-cards';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { RowGroup } from '../../ui/rows';
import { SwitchRow } from '../../ui/switch-row';

/** Lumière de l'écran : les trois thèmes, ou celui que le téléphone demande. */
export function LightChoice({ hasFrench }: { readonly hasFrench: boolean }) {
  const { name } = useAppTheme();
  const { settings, updateSettings } = useSettings();
  return (
    <View style={styles.choice}>
      <View style={styles.cards}>
        <LightCards />
      </View>
      {!hasFrench && (
        <RowGroup>
          <SwitchRow
            label="Clair ou sombre, comme le téléphone"
            value={settings.theme === 'system'}
            onChange={(isSystem) => updateSettings({ theme: isSystem ? 'system' : name })}
          />
        </RowGroup>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { gap: SPACE[3] },
  cards: { paddingHorizontal: SPACE[4] },
});
