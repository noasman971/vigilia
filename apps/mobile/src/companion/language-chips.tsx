import { useSettingControls } from '../preferences/settings-context';
import type { AppSettings } from '../preferences/settings';
import { Chips, type ChipChoice } from '../ui/pills';

const LANGUAGES: readonly ChipChoice<AppSettings['language']>[] = [
  { value: 'both', label: 'Latin et français' },
  { value: 'latin', label: 'Latin' },
  { value: 'french', label: 'Français' },
];

/** Langue d'une prière qui a les deux textes. */
export function LanguageChips() {
  const { settings, updateSettings } = useSettingControls();
  return (
    <Chips
      label="Langue"
      choices={LANGUAGES}
      value={settings.language}
      onChange={(language) => updateSettings({ language })}
    />
  );
}
