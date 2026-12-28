import { StyleSheet, View } from 'react-native';
import { countFault } from '../../companion/diary';
import { changeDiary } from '../../companion/use-diary';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';

type FaultCountProps = { readonly id: string; readonly count: number };

/** Combien de fois : moins, le compte, plus. */
export function FaultCount({ id, count }: FaultCountProps) {
  return (
    <View style={styles.line}>
      <CountButton icon="minus" label="Moins" isDisabled={count < 2} id={id} change={-1} />
      <AppText type="label" family={FONT.touch} accessibilityLiveRegion="polite">
        {`${count} fois`}
      </AppText>
      <CountButton icon="plus" label="Plus" isDisabled={false} id={id} change={1} />
    </View>
  );
}

type CountButtonProps = {
  readonly icon: 'minus' | 'plus';
  readonly label: string;
  readonly isDisabled: boolean;
  readonly id: string;
  readonly change: number;
};

function CountButton({ icon, label, isDisabled, id, change }: CountButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => changeDiary((diary) => countFault(diary, id, change))}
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
