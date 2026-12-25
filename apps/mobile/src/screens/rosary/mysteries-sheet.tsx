import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MYSTERY_SERIES, type MysterySeries } from '../../devotions/rosary-steps';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Segments } from '../../ui/segments';
import { SwitchRow } from '../../ui/switch-row';
import { MYSTERIES_NOTE, SERIES_LABELS } from './rosary-words';

type MysteriesSheetProps = {
  readonly visible: boolean;
  readonly series: MysterySeries;
  readonly onClose: () => void;
  readonly onChangeSeries: (series: MysterySeries) => void;
  readonly onRestart: () => void;
};

const SERIES_CHOICES = MYSTERY_SERIES.map((value) => ({ value, label: SERIES_LABELS[value] }));

/** Feuille « Mystères » : la série, le texte montré ou masqué, la vibration, et recommencer, après confirmation. */
export function MysteriesSheet(props: MysteriesSheetProps) {
  const { visible, series, onClose, onChangeSeries, onRestart } = props;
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
    <BottomSheet visible={visible} title="Chapelet" variant="tall" onClose={close}>
      <View style={styles.rows}>
        <Segments label="Mystères" value={series} choices={SERIES_CHOICES} onChange={onChangeSeries} />
        <AppText type="small" tone="inkSoft">
          {MYSTERIES_NOTE}
        </AppText>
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
        {isAsking ? (
          <View style={styles.question}>
            <AppText type="ui">Votre place dans ce chapelet sera oubliée.</AppText>
            <Button label="Oui, reprendre au début" onPress={restart} />
          </View>
        ) : (
          <Button label="Recommencer" onPress={() => setAsking(true)} style={styles.restart} />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[3] },
  question: { gap: SPACE[2] },
  restart: { alignSelf: 'flex-start' },
});
