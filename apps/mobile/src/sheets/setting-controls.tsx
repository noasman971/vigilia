/** Commandes reliées à un réglage : les mêmes dans l'écran Réglages et dans le panneau « Aa ». */
import type { TextStyle } from 'react-native';
import { PRAYER_SIZES, type AppSettings } from '../preferences/settings';
import { useSettingControls } from '../preferences/settings-context';
import { AppText, type AppTextProps } from '../ui/app-text';
import { Segments } from '../ui/segments';
import { Stepper } from '../ui/stepper';
import { CHOICES, describePrayerSize, type ChoiceKey } from './setting-choices';

type ControlNameProps = Pick<AppTextProps, 'type' | 'tone' | 'family'> & {
  readonly style?: TextStyle;
  readonly children: string;
};

/** Nom écrit à côté d'une commande. La commande le dit déjà : le lecteur d'écran ne l'entend pas deux fois. */
export function ControlName({ children, ...rest }: ControlNameProps) {
  return (
    <AppText {...rest} accessible={false} accessibilityElementsHidden importantForAccessibility="no">
      {children}
    </AppText>
  );
}

type SettingSegmentsProps<Key extends ChoiceKey> = {
  readonly settingKey: Key;
  /** Nom dit avant chaque choix par le lecteur d'écran. */
  readonly label: string;
  readonly isCompact?: boolean;
};

/** Choix nommés d'un réglage. */
export function SettingSegments<Key extends ChoiceKey>({
  settingKey,
  label,
  isCompact,
}: SettingSegmentsProps<Key>) {
  const { settings, updateSettings } = useSettingControls();
  return (
    <Segments<AppSettings[Key]>
      label={label}
      value={settings[settingKey]}
      choices={CHOICES[settingKey]}
      onChange={(value) => updateSettings({ [settingKey]: value } as Partial<AppSettings>)}
      isCompact={isCompact}
    />
  );
}

/** Taille du texte prié, avec « − » et « + ». */
export function PrayerSizeStepper() {
  const { settings, updateSettings } = useSettingControls();
  return (
    <Stepper
      label="Taille du texte"
      value={settings.prayerSize}
      choices={PRAYER_SIZES}
      onChange={(prayerSize) => updateSettings({ prayerSize })}
      formatValue={describePrayerSize}
    />
  );
}
