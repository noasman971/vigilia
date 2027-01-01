import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { hasFrenchMass, hasMassNotes, hasNotesOfKind } from '../companion/mass-words';
import { useMassWords } from '../companion/use-texts';
import { useSettingControls } from '../preferences/settings-context';
import type { ReadingTab } from '../reading/reading-row-presence';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { FONT, TYPE } from '../theme/typography';
import { BottomSheet } from '../ui/bottom-sheet';
import { RowGroup } from '../ui/rows';
import { SwitchRow } from '../ui/switch-row';
import { LightCards } from './light-cards';
import { PrayerSizeLetters } from './prayer-size-letters';
import { NUMBER_WORDS, RUBRIC_WORDS } from './setting-choices';
import { ControlName, SettingSegments } from './setting-controls';

/** Colonne des noms, en lettres (`em`) d'un bouton : « Interligne » y tient. */
const LABEL_WIDTH_EM = 5.2;

export type TextSettingsSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Page de lecture d'où la feuille s'ouvre : la messe a un réglage de plus. */
  readonly tab?: ReadingTab;
};

/**
 * Feuille des réglages de lecture. Elle reste basse et sans voile : chaque touche change tout de suite le texte,
 * qu'on voit au-dessus.
 */
export function TextSettingsSheet({ visible, onClose, tab }: TextSettingsSheetProps) {
  return (
    <BottomSheet visible={visible} title="Réglages" variant="half" onClose={onClose}>
      <TextSettings tab={tab} />
    </BottomSheet>
  );
}

/** Contenu de la feuille : monté seulement quand elle est ouverte. */
function TextSettings({ tab }: Pick<TextSettingsSheetProps, 'tab'>) {
  const words = useMassWords();
  const isMass = tab === 'mass';
  const hasNotes = hasMassNotes(words);
  const massSwitches = hasNotesOfKind(words, 'g')
    ? MASS_SWITCHES
    : hasNotes
      ? NOTED_MASS_SWITCHES
      : LATIN_MASS_SWITCHES;
  return (
    <View style={styles.settings}>
      {isMass && hasFrenchMass(words) && (
        <SettingBlock label="Langue">
          <SettingSegments settingKey="language" label="Langue" />
        </SettingBlock>
      )}
      {isMass && hasNotes && (
        <SettingBlock label="Messe">
          <SettingSegments settingKey="massForm" label="Messe" />
        </SettingBlock>
      )}
      <SettingBlock label="Taille du texte">
        <PrayerSizeLetters />
      </SettingBlock>
      <SettingLine label="Interligne">
        <SettingSegments settingKey="leading" label="Interligne" isCompact />
      </SettingLine>
      <SettingBlock label="Lumière">
        <LightCards />
      </SettingBlock>
      <Switches keys={isMass ? massSwitches : PRAYER_SWITCHES} />
    </View>
  );
}

const SWITCHES = {
  showGestures: { label: 'Gestes et attitudes', ...RUBRIC_WORDS },
  showExplanations: { label: 'Notes explicatives', ...RUBRIC_WORDS },
  showServerCues: { label: 'Consignes du servant', ...RUBRIC_WORDS },
  showEngravings: { label: 'Dessins', ...NUMBER_WORDS },
  showRubrics: { label: 'Rubriques', ...RUBRIC_WORDS },
  showVerseNumbers: { label: 'Numéros des versets', ...NUMBER_WORDS },
  showLowMassPrayers: { label: 'Prières après la messe basse', ...RUBRIC_WORDS },
} as const;
type SwitchName = keyof typeof SWITCHES;

/** Interrupteurs de la messe avec ses gestes et ses notes, des autres prières, de la messe en latin, sans notes puis avec. */
const MASS_SWITCHES: readonly SwitchName[] = [
  'showGestures',
  'showExplanations',
  'showServerCues',
  'showEngravings',
];
const PRAYER_SWITCHES: readonly SwitchName[] = ['showEngravings', 'showRubrics', 'showVerseNumbers'];
const LATIN_MASS_SWITCHES: readonly SwitchName[] = [...PRAYER_SWITCHES, 'showLowMassPrayers'];
const NOTED_MASS_SWITCHES: readonly SwitchName[] = ['showExplanations', ...LATIN_MASS_SWITCHES];

function Switches({ keys }: { readonly keys: readonly SwitchName[] }) {
  const { settings, updateSettings } = useSettingControls();
  const { margins } = useAppTheme();
  return (
    <View style={{ marginHorizontal: -margins.margin }}>
      <RowGroup>
        {keys.map((key) => (
          <SwitchRow
            key={key}
            value={settings[key]}
            onChange={(value) => updateSettings({ [key]: value })}
            {...SWITCHES[key]}
          />
        ))}
      </RowGroup>
    </View>
  );
}

type SettingProps = { readonly label: string; readonly children: ReactNode };

/** Un nom, et sa commande dessous. */
function SettingBlock({ label, children }: SettingProps) {
  return (
    <View style={styles.block}>
      <ControlName type="small" family={FONT.text} tone="inkSoft">
        {label}
      </ControlName>
      {children}
    </View>
  );
}

/** Un nom et sa commande, côte à côte ; l'un sous l'autre si la place manque. */
function SettingLine({ label, children }: SettingProps) {
  const { shape } = useAppTheme();
  if (shape.isNarrow || shape.hasSmallMargins) return <SettingBlock label={label}>{children}</SettingBlock>;
  return (
    <View style={styles.line}>
      <ControlName
        type="label"
        family={FONT.touch}
        style={{ width: LABEL_WIDTH_EM * TYPE.label.size * shape.fontScale }}
      >
        {label}
      </ControlName>
      <View style={styles.control}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  settings: { gap: SPACE[4] },
  block: { gap: SPACE[2] },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  control: { flex: 1 },
});
