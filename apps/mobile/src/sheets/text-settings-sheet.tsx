import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useContentState } from '../content/content-context';
import { useSettings } from '../preferences/settings-context';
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
import { readContentFacts } from './text-provenance';

/** Colonne des noms, en lettres (`em`) d'un bouton : « Interligne » y tient. */
const LABEL_WIDTH_EM = 5.2;

export type TextSettingsSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Page de lecture d'où la feuille s'ouvre : la messe a un réglage de plus. */
  readonly tab?: ReadingTab;
};

/**
 * Feuille « Aa » : réglages de lecture. Elle reste basse et sans voile : chaque touche change tout de suite le texte,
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
  const hasFrench = useHasFrench();
  return (
    <View style={styles.settings}>
      {hasFrench && (
        <SettingBlock label="Langue">
          <SettingSegments settingKey="language" label="Langue" />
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
      <Switches tab={tab} />
    </View>
  );
}

/** Vrai si la base installée a des traductions : sans elles, il n'y a pas de langue à choisir. */
function useHasFrench(): boolean {
  const { state } = useContentState();
  const rows = state.status === 'ready' ? state.content.rows : null;
  return useMemo(() => rows !== null && readContentFacts(rows).hasFrench, [rows]);
}

function Switches({ tab }: Pick<TextSettingsSheetProps, 'tab'>) {
  const { settings, updateSettings } = useSettings();
  const { margins } = useAppTheme();
  return (
    <View style={{ marginHorizontal: -margins.margin }}>
      <RowGroup>
        <SwitchRow
          label="Dessins"
          value={settings.showEngravings}
          onChange={(showEngravings) => updateSettings({ showEngravings })}
          {...NUMBER_WORDS}
        />
        <SwitchRow
          label="Rubriques"
          value={settings.showRubrics}
          onChange={(showRubrics) => updateSettings({ showRubrics })}
          {...RUBRIC_WORDS}
        />
        <SwitchRow
          label="Numéros des versets"
          value={settings.showVerseNumbers}
          onChange={(showVerseNumbers) => updateSettings({ showVerseNumbers })}
          {...NUMBER_WORDS}
        />
        {tab === 'mass' && (
          <SwitchRow
            label="Prières après la messe basse"
            value={settings.showLowMassPrayers}
            onChange={(showLowMassPrayers) => updateSettings({ showLowMassPrayers })}
            {...RUBRIC_WORDS}
          />
        )}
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
