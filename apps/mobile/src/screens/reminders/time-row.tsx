/** Ligne d'un rappel : son heure, qui s'ouvre, et son interrupteur, à part. */
import { StyleSheet, View } from 'react-native';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { SwitchTrack } from '../../ui/switch-row';
import { Touchable } from '../../ui/touchable';

type TimeRowProps = {
  /** « 18 h », ou ce que l'interrupteur allume. */
  readonly title: string;
  readonly text: string;
  readonly isOn: boolean;
  /** Nom de l'interrupteur pour le lecteur d'écran : la ligne en a deux à dire. */
  readonly switchLabel: string;
  readonly onOpen: () => void;
  readonly onToggle: (isOn: boolean) => void;
};

export function TimeRow({ title, text, isOn, switchLabel, onOpen, onToggle }: TimeRowProps) {
  return (
    <View style={styles.row}>
      <Touchable
        accessibilityLabel={`${title}, ${text}`}
        accessibilityHint="Change l’heure"
        onPress={onOpen}
        style={styles.words}
      >
        <AppText type="lead" family={FONT.touchStrong} tone={isOn ? 'ink' : 'inkSoft'}>
          {title}
        </AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {text}
        </AppText>
      </Touchable>
      <Touchable
        accessibilityRole="switch"
        accessibilityLabel={switchLabel}
        accessibilityState={{ checked: isOn }}
        accessibilityValue={{ text: isOn ? 'Oui' : 'Non' }}
        onPress={() => onToggle(!isOn)}
        style={styles.switch}
      >
        <SwitchTrack value={isOn} />
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: SPACE[3], minHeight: 66 },
  words: { flex: 1, alignItems: 'flex-start', gap: 2, paddingVertical: SPACE[2] },
  switch: { alignItems: 'flex-end', paddingLeft: SPACE[2] },
});
