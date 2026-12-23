import { StyleSheet } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { Touchable, type TouchableProps } from './touchable';

export type ButtonProps = Omit<TouchableProps, 'children'> & {
  readonly label: string;
  readonly icon?: IconName;
};

/** Bouton encadré. Son nom à l'écran est aussi celui du lecteur d'écran, sauf `accessibilityLabel`. */
export function Button({ label, icon, style, ...rest }: ButtonProps) {
  const { colors } = useAppTheme();
  const ink = rest.disabled === true ? 'inkSoft' : 'ink';
  return (
    <Touchable {...rest} style={[styles.button, { borderColor: colors.contour }, style]}>
      {icon !== undefined && <Icon name={icon} color={colors[ink]} />}
      <AppText type="ui" family={FONT.textSemiBold} tone={ink} style={styles.label}>
        {label}
      </AppText>
    </Touchable>
  );
}

/** Action secondaire : un mot souligné, sans cadre. */
export function LinkButton({ label, icon, style, ...rest }: ButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable {...rest} style={[styles.link, style]}>
      {icon !== undefined && <Icon name={icon} color={colors.inkSoft} />}
      <AppText type="small" tone="inkSoft" style={styles.underlined}>
        {label}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingVertical: SPACE[2],
    paddingHorizontal: SPACE[4],
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.medium,
  },
  label: { flexShrink: 1, textAlign: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[2] },
  underlined: { flexShrink: 1, textDecorationLine: 'underline' },
});
