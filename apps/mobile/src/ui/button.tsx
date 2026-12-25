import { StyleSheet, View } from 'react-native';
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
      <AppText
        type="ui"
        family={FONT.textSemiBold}
        tone={ink}
        style={icon === undefined ? styles.label : styles.besideIcon}
      >
        {label}
      </AppText>
    </Touchable>
  );
}

type LinkButtonProps = ButtonProps & {
  /** Vrai : sur une page de titre, où les lignes d'un long lien se centrent aussi. */
  readonly isCentered?: boolean;
};

/**
 * Action secondaire : un mot souligné, sans cadre. Le trait est celui de la case, comme sous la date : le soulignement du
 * texte se perdait quand le téléphone tournait ou changeait de thème (Expo Go 58.0.6).
 */
export function LinkButton({ label, icon, isCentered = false, style, ...rest }: LinkButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable {...rest} style={[styles.link, isCentered && styles.centered, style]}>
      {icon !== undefined && <Icon name={icon} color={colors.inkSoft} />}
      <View style={[styles.underlined, { borderColor: colors.inkSoft }]}>
        <AppText type="small" tone="inkSoft" style={isCentered && styles.centeredText}>
          {label}
        </AppText>
      </View>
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
  // « Revenir à : Psaume 4 » : dans une case à sa mesure, le nom pourrait se couper avant son chiffre (`AppText`).
  besideIcon: { flexGrow: 1, flexShrink: 1 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[2] },
  centered: { alignSelf: 'center' },
  centeredText: { textAlign: 'center' },
  underlined: { flexShrink: 1, borderBottomWidth: STROKE.hair },
});
