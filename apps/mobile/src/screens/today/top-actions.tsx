import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { preferences } from '../../preferences/store';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { toggleChurchTheme } from './church-theme';
import { SEARCH_LABEL } from './today-sizes';

type TopActionsProps = {
  /** Distance du bord au texte de l'écran, du côté du fil : « Rechercher » s'aligne dessus. */
  readonly textInset: number;
};

/**
 * Haut de l'écran : la recherche du côté du fil ; « Église » et les réglages dans l'autre coin. Le milieu
 * reste libre pour la lampe d'une fête. Grand texte : la recherche passe sous les deux autres.
 */
export function TopActions({ textInset }: TopActionsProps) {
  const { shape } = useAppTheme();
  const { settings } = useSettings();
  const isLeftHand = settings.hand === 'left';
  const rowDirection = isLeftHand ? styles.mirrored : styles.row;
  const side = textInset - SPACE[3];
  const sides = shape.isNarrow
    ? { paddingHorizontal: SPACE[3] }
    : isLeftHand
      ? { paddingLeft: SPACE[3], paddingRight: side }
      : { paddingLeft: side, paddingRight: SPACE[3] };
  if (shape.isNarrow) {
    return (
      <View style={[styles.stack, isLeftHand ? styles.stackLeft : styles.stackRight, sides]}>
        <View style={rowDirection}>
          <ChurchButton />
          <SettingsButton />
        </View>
        <SearchButton />
      </View>
    );
  }
  return (
    <View style={[rowDirection, styles.spread, sides]}>
      <SearchButton />
      <View style={rowDirection}>
        <ChurchButton />
        <SettingsButton />
      </View>
    </View>
  );
}

/** Lumière très faible en un appui, puis retour au thème d'avant. */
function ChurchButton() {
  const { colors } = useAppTheme();
  const { settings, updateSettings } = useSettings();
  const isActive = settings.theme === 'church';
  return (
    <Touchable
      accessibilityRole="switch"
      accessibilityLabel="Église, lumière très faible"
      accessibilityState={{ checked: isActive }}
      onPress={() => updateSettings({ theme: toggleChurchTheme(settings.theme, preferences) })}
      style={styles.action}
    >
      <Icon name="church" isActive={isActive} />
      <AppText type="small" family={isActive ? FONT.textSemiBold : FONT.textMedium}>
        Église
      </AppText>
      {isActive && <View style={[styles.mark, { backgroundColor: colors.ink }]} />}
    </Touchable>
  );
}

function SettingsButton() {
  const router = useRouter();
  return (
    <Touchable
      accessibilityLabel="Réglages"
      onPress={() => router.navigate('/reglages')}
      style={styles.action}
    >
      <Icon name="settings" />
    </Touchable>
  );
}

function SearchButton() {
  const router = useRouter();
  return (
    <Touchable onPress={() => router.navigate('/recherche')} style={styles.action}>
      <AppText type="small" tone="inkSoft">
        {SEARCH_LABEL}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE[1] },
  mirrored: { flexDirection: 'row-reverse', gap: SPACE[1] },
  spread: { justifyContent: 'space-between' },
  stack: { flexDirection: 'column' },
  stackRight: { alignItems: 'flex-end' },
  stackLeft: { alignItems: 'flex-start' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[3],
  },
  mark: { position: 'absolute', left: 0, right: 0, bottom: 0, height: STROKE.strong },
});
