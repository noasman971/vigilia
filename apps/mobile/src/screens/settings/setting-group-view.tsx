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
import type { SettingField, SettingGroup } from './setting-groups';
import { SizeSlider } from './size-slider';

type SwitchField = Extract<SettingField, { readonly kind: 'switch' }>;
type ShownField = Exclude<SettingField, SwitchField>;

type SettingGroupViewProps = {
  readonly group: SettingGroup;
  /** Vrai : la base a du français, la langue se choisit. */
  readonly hasFrench: boolean;
  /** Lignes de plus, au bas de la carte. */
  readonly children?: ReactNode;
};

/** Un groupe : son titre, ses choix posés sur la page, puis ses interrupteurs dans une carte. */
export function SettingGroupView({ group, hasFrench, children }: SettingGroupViewProps) {
  const { settings, updateSettings } = useSettings();
  const controls = group.fields.filter((field): field is ShownField => field.kind !== 'switch');
  const switches = group.fields.filter((field): field is SwitchField => field.kind === 'switch');
  return (
    <View>
      <SectionTitle>{group.title}</SectionTitle>
      <View style={styles.controls}>
        {controls.map(
          (field) => (field.key !== 'language' || hasFrench) && <Control key={field.key} field={field} />,
        )}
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

function Control({ field }: { readonly field: ShownField }) {
  if (field.kind === 'size') return <SizeSlider />;
  if (field.key === 'theme') return <LightChoice />;
  return <NamedChoice settingKey={field.key} label={field.label} />;
}

type NamedChoiceProps = {
  readonly settingKey: Extract<ShownField, { readonly kind: 'choice' }>['key'];
  readonly label: string;
};

/** Un choix et son nom : à côté pour l'interligne, au-dessus pour un nom plus long. */
function NamedChoice({ settingKey, label }: NamedChoiceProps) {
  const { shape } = useAppTheme();
  const isBeside = settingKey === 'leading' && !shape.isNarrow;
  return (
    <View style={[styles.choice, isBeside && styles.beside]}>
      <ControlName
        type={isBeside ? 'label' : 'small'}
        family={isBeside ? FONT.touch : FONT.text}
        tone={isBeside ? 'ink' : 'inkSoft'}
        style={styles.name}
      >
        {label}
      </ControlName>
      <View style={isBeside && styles.fill}>
        <SettingSegments settingKey={settingKey} label={label} isCompact={isBeside} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: SPACE[4] },
  choice: { gap: SPACE[2], paddingHorizontal: SPACE[4] },
  beside: { flexDirection: 'row', alignItems: 'center' },
  name: { paddingHorizontal: SPACE[1] },
  fill: { flex: 1 },
});
