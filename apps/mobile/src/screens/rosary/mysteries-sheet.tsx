import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MysterySeries } from '../../devotions/rosary-steps';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Segments } from '../../ui/segments';
import { SwitchRow } from '../../ui/switch-row';
import { SERIES_CHOICES } from './rosary-words';

type MysteriesSheetProps = {
  readonly visible: boolean;
  readonly series: MysterySeries;
  readonly onClose: () => void;
  /** Appelé une fois la feuille partie : une autre peut s'ouvrir. */
  readonly onClosed: () => void;
  readonly onChangeSeries: (series: MysterySeries) => void;
  readonly onRestart: () => void;
  /** Passe aux réglages de lecture : taille, interligne, lumière. */
  readonly onOpenTextSettings: () => void;
};

/** Feuille du chapelet : la série, le texte montré ou masqué, la vibration, la lecture, et recommencer, après confirmation. */
export function MysteriesSheet(props: MysteriesSheetProps) {
  const { visible, series, onClose, onClosed, onChangeSeries, onRestart, onOpenTextSettings } = props;
  const { settings, updateSettings } = useSettings();
  const [isAsking, setAsking] = useState(false);
  const close = () => {
    setAsking(false);
    onClose();
  };
  const restart = () => {
    onRestart();
    close();
  };
  return (
    <BottomSheet visible={visible} title="Chapelet" variant="tall" onClose={close} onClosed={onClosed}>
      <View style={styles.rows}>
        <Segments label="Mystères" value={series} choices={SERIES_CHOICES} onChange={onChangeSeries} />
        <SwitchRow
          label="Texte de la prière"
          value={settings.showRosaryText}
          onChange={(showRosaryText) => updateSettings({ showRosaryText })}
          onText="Montré"
          offText="Masqué"
        />
        <SwitchRow
          label="Vibration à chaque grain"
          value={settings.rosaryVibration}
          onChange={(rosaryVibration) => updateSettings({ rosaryVibration })}
        />
        <Button label="Réglages de lecture" onPress={onOpenTextSettings} style={styles.start} />
        {isAsking ? (
          <View style={styles.question}>
            <AppText type="ui">Votre place dans ce chapelet sera oubliée.</AppText>
            <Button label="Oui, reprendre au début" onPress={restart} />
          </View>
        ) : (
          <Button label="Recommencer" onPress={() => setAsking(true)} style={styles.start} />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[3] },
  question: { gap: SPACE[2] },
  start: { alignSelf: 'flex-start' },
});
