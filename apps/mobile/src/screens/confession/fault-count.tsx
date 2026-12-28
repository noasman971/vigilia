import { StyleSheet, View } from 'react-native';
import { countFault, type FaultMark } from '../../companion/diary';
import { changeDiary } from '../../companion/use-diary';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { shortenWords, type CheckedFault } from './fault-words';

/** Combien de fois : moins, le compte, plus. Les boutons nomment leur faute : l'écran en a une paire par ligne. */
export function FaultCount({ fault }: { readonly fault: CheckedFault }) {
  const { count } = fault;
  const words = shortenWords(fault.text);
  return (
    <View style={styles.line}>
      <CountButton
        icon="minus"
        label={`Une fois de moins : ${words}`}
        isDisabled={count < 2}
        mark={fault}
        change={-1}
      />
      <AppText type="label" family={FONT.touch} accessibilityLiveRegion="polite">
        {`${count} fois`}
      </AppText>
      <CountButton
        icon="plus"
        label={`Une fois de plus : ${words}`}
        isDisabled={false}
        mark={fault}
        change={1}
      />
    </View>
  );
}

type CountButtonProps = {
  readonly icon: 'minus' | 'plus';
  readonly label: string;
  readonly isDisabled: boolean;
  readonly mark: FaultMark;
  readonly change: number;
};

function CountButton({ icon, label, isDisabled, mark, change }: CountButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => changeDiary((diary) => countFault(diary, mark, change))}
      style={[styles.button, { borderColor: colors.hairline }, isDisabled && styles.disabled]}
    >
      <Icon name={icon} size={18} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingLeft: 36,
    paddingBottom: SPACE[2],
  },
  button: { alignItems: 'center', borderWidth: STROKE.hair, borderRadius: RADIUS.round },
  disabled: { opacity: 0.35 },
});
