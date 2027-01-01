import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LISTENING_RATES } from '../preferences/settings';
import { useSettingControls } from '../preferences/settings-context';
import { ControlName } from '../sheets/setting-controls';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { BottomSheet } from '../ui/bottom-sheet';
import { Stepper } from '../ui/stepper';
import { SwitchRow } from '../ui/switch-row';
import { listeningPlayer } from './device-player';
import { describeProblem, formatRate } from './listening-words';
import type { ListeningProblem } from './player';

type ListeningSettingsSheetProps = {
  readonly visible: boolean;
  /** Vrai : ce texte a une suite, qui s'enchaîne. */
  readonly hasNext: boolean;
  readonly onClose: () => void;
};

/** Feuille « Écoute » : la vitesse, et la fin du chapitre. */
export function ListeningSettingsSheet({ visible, hasNext, onClose }: ListeningSettingsSheetProps) {
  const { settings, updateSettings } = useSettingControls();
  return (
    <BottomSheet visible={visible} title="Écoute" variant="half" onClose={onClose}>
      <View style={styles.settings}>
        <View style={styles.setting}>
          <ControlName type="small" family={FONT.text} tone="inkSoft">
            Vitesse
          </ControlName>
          <Stepper
            label="Vitesse"
            value={settings.listeningRate}
            choices={LISTENING_RATES}
            onChange={(listeningRate) => updateSettings({ listeningRate })}
            formatValue={formatRate}
            lessLabel="Plus lent"
            moreLabel="Plus vite"
          />
        </View>
        {hasNext && (
          <SwitchRow
            label="S’arrêter à la fin du chapitre"
            value={settings.stopsAtChapterEnd}
            onChange={(stopsAtChapterEnd) => updateSettings({ stopsAtChapterEnd })}
          />
        )}
      </View>
    </BottomSheet>
  );
}

/** Pourquoi la voix ne lit pas, et comment en installer une. */
export function ListeningProblemSheet({ problem }: { readonly problem: ListeningProblem['kind'] | null }) {
  // Le contenu reste le même pendant que la feuille s'en va.
  const [shown, setShown] = useState(problem);
  if (problem !== null && problem !== shown) setShown(problem);
  const sentences = describeProblem(shown ?? 'no-voice', Platform.OS === 'ios' ? 'ios' : 'android');
  return (
    <BottomSheet
      visible={problem !== null}
      title="Écouter"
      variant="half"
      onClose={listeningPlayer.forgetProblem}
    >
      <View style={styles.settings}>
        {sentences.map((sentence) => (
          <AppText key={sentence} type="ui" family={FONT.text}>
            {sentence}
          </AppText>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ settings: { gap: SPACE[4] }, setting: { gap: SPACE[2] } });
