import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { ControlName, SettingSegments } from '../../sheets/setting-controls';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { SectionTitle } from '../../ui/page';
import { RowGroup } from '../../ui/rows';
import { SwitchRow } from '../../ui/switch-row';
import { LightChoice } from './light-choice';
import { COMPANION_SETTINGS, type SettingField, type SettingGroup } from './setting-groups';
import { SizeSlider } from './size-slider';

type SwitchField = Extract<SettingField, { readonly kind: 'switch' }>;
type ShownField = Exclude<SettingField, SwitchField>;

type SettingGroupViewProps = {
  readonly group: SettingGroup;
  /** Vrai : la bibliothèque a la messe en français, la langue et les notes se choisissent. */
  readonly hasFrench: boolean;
  /** Lignes de plus, au bas de la carte. */
  readonly children?: ReactNode;
};

/** Un groupe : son titre, ses choix posés sur la page, puis ses interrupteurs dans une carte. */
export function SettingGroupView({ group, hasFrench, children }: SettingGroupViewProps) {
  const { settings, updateSettings } = useSettings();
  const fields = group.fields.filter(({ key }) => hasFrench || !COMPANION_SETTINGS.has(key));
  const controls = fields.filter((field): field is ShownField => field.kind !== 'switch');
  const switches = fields.filter((field): field is SwitchField => field.kind === 'switch');
  return (
    <View>
      {group.title === '' ? <View style={styles.untitled} /> : <SectionTitle>{group.title}</SectionTitle>}
      <View style={[styles.controls, hasFrench && styles.tight]}>
        {controls.map((field) => (
          <Control key={field.key} field={field} hasFrench={hasFrench} />
        ))}
        {(switches.length > 0 || children !== undefined) && (
          <RowGroup>
            {switches.map(({ key, label, onText, offText }) => (
              <SwitchRow
                key={key}
                label={label}
                value={settings[key]}
                onChange={(value) => updateSettings({ [key]: value })}
                onText={onText}
                offText={offText}
              />
            ))}
            {children}
          </RowGroup>
        )}
      </View>
    </View>
  );
}

function Control({ field, hasFrench }: { readonly field: ShownField; readonly hasFrench: boolean }) {
  if (field.kind === 'size') return <SizeSlider />;
  if (field.key === 'theme') return <LightChoice hasFrench={hasFrench} />;
  return <NamedChoice settingKey={field.key} label={field.label} isNamed={field.key !== 'massForm'} />;
}

type NamedChoiceProps = {
  readonly settingKey: Extract<ShownField, { readonly kind: 'choice' }>['key'];
  readonly label: string;
  /** Faux : le titre du groupe le nomme déjà. */
  readonly isNamed: boolean;
};

/** Un choix et son nom : à côté pour l'interligne, au-dessus pour un nom plus long. */
function NamedChoice({ settingKey, label, isNamed }: NamedChoiceProps) {
  const { shape } = useAppTheme();
  const isBeside = (settingKey === 'leading' || settingKey === 'letter') && !shape.isNarrow;
  return (
    <View style={[styles.choice, isBeside && styles.beside]}>
      {isNamed && (
        <ControlName
          type={isBeside ? 'label' : 'small'}
          family={isBeside ? FONT.touch : FONT.text}
          tone={isBeside ? 'ink' : 'inkSoft'}
          style={styles.name}
        >
          {label}
        </ControlName>
      )}
      <View style={isBeside && styles.fill}>
        <SettingSegments settingKey={settingKey} label={label} isCompact={isBeside} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  untitled: { height: SPACE[3] },
  tight: { gap: SPACE[2] },
  controls: { gap: SPACE[4] },
  choice: { gap: SPACE[2], paddingHorizontal: SPACE[4] },
  beside: { flexDirection: 'row', alignItems: 'center' },
  name: { paddingHorizontal: SPACE[1] },
  fill: { flex: 1 },
});
