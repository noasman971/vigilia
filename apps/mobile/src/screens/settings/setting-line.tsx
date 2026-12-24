import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { ControlName, PrayerSizeStepper, SettingSegments } from '../../sheets/setting-controls';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { SwitchRow } from '../../ui/switch-row';
import type { SettingField } from './setting-groups';

type SettingLineProps = {
  readonly field: SettingField;
  /** Phrase discrète sous la commande, quand elle dépend du contenu installé. */
  readonly note?: string;
};

/** Une ligne de réglage, selon son genre. */
export function SettingLine({ field, note }: SettingLineProps) {
  const { settings, updateSettings } = useSettings();
  switch (field.kind) {
    case 'switch':
      return (
        <SwitchRow
          label={field.label}
          value={settings[field.key]}
          onChange={(value) => updateSettings({ [field.key]: value })}
          onText={field.onText}
          offText={field.offText}
        />
      );
    case 'size':
      return (
        <NamedControl label={field.label}>
          <PrayerSizeStepper />
        </NamedControl>
      );
    case 'choice':
      return (
        <NamedControl label={field.label} note={note ?? field.note}>
          <SettingSegments settingKey={field.key} label={field.label} />
        </NamedControl>
      );
  }
}

type NamedControlProps = { readonly label: string; readonly note?: string; readonly children: ReactNode };

/** Le nom au-dessus de la commande, et sa note dessous. */
function NamedControl({ label, note, children }: NamedControlProps) {
  return (
    <View style={styles.control}>
      <ControlName type="ui">{label}</ControlName>
      {children}
      {note !== undefined && (
        <AppText type="small" tone="inkSoft">
          {note}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ control: { gap: SPACE[2] } });
