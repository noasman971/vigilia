import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSideBleed } from '../../layout/use-side-bleed';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AaMark } from '../../ui/aa-mark';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import type { RosaryLayout } from './rosary-layout';

type RosaryBarProps = {
  readonly layout: RosaryLayout;
  /** `null` au premier grain. */
  readonly onPrevious: (() => void) | null;
  /** `null` au dernier grain : « Terminer » prend la place de « Suivant ». */
  readonly onNext: (() => void) | null;
  readonly onFinish: () => void;
  readonly onOpenMysteries: () => void;
  readonly onOpenTextSettings: () => void;
};

/** Barre du bas du chapelet, en miroir de la main gauche. En grand texte, deux rangées : aucun mot n'est coupé. */
export function RosaryBar(props: RosaryBarProps) {
  const { layout, onPrevious, onNext, onFinish, onOpenMysteries, onOpenTextSettings } = props;
  const { colors } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const bleed = useSideBleed();
  const isShared = layout.hasTwoBarRows;
  const size = [
    styles.command,
    { minHeight: layout.barHeight, paddingHorizontal: layout.barPadding },
    isShared && styles.half,
  ];
  // Une vue par commande (`key`) : quand la barre passe à une rangée, « Précédent » gardait le nom de « Mystères ».
  const previous = (
    <Touchable key="previous" disabled={onPrevious === null} onPress={onPrevious ?? undefined} style={size}>
      <AppText type="ui" tone={onPrevious === null ? 'inkSoft' : 'ink'}>
        Précédent
      </AppText>
    </Touchable>
  );
  const settings = (
    <>
      <Touchable
        key="mysteries"
        accessibilityLabel="Mystères et réglages du chapelet"
        onPress={onOpenMysteries}
        style={size}
      >
        <AppText type="ui">Mystères</AppText>
      </Touchable>
      <Touchable
        key="text-settings"
        accessibilityLabel="Aa, réglages de lecture"
        onPress={onOpenTextSettings}
        style={size}
      >
        <AaMark />
      </Touchable>
    </>
  );
  const next = (
    <Touchable
      key="next"
      onPress={onNext ?? onFinish}
      style={[size, styles.next, { backgroundColor: colors.selected }]}
    >
      <AppText type={isShared ? 'ui' : 'lead'} family={FONT.textSemiBold}>
        {onNext === null ? 'Terminer' : 'Suivant'}
      </AppText>
      {onNext !== null && layout.hasArrow && <Icon name="right" />}
    </Touchable>
  );
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.rim, borderColor: colors.hairline },
        bleed,
        { paddingBottom: bottom },
      ]}
    >
      {isShared ? (
        <>
          <BarRow>{settings}</BarRow>
          <BarRow>
            {previous}
            {next}
          </BarRow>
        </>
      ) : (
        <BarRow>
          {previous}
          {settings}
          {next}
        </BarRow>
      )}
    </View>
  );
}

function BarRow({ children }: { readonly children: ReactNode }) {
  const { settings } = useSettings();
  return <View style={[styles.row, settings.hand === 'left' && styles.mirrored]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: STROKE.hair },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  mirrored: { flexDirection: 'row-reverse' },
  command: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE[2] },
  half: { flex: 1 },
  next: { flex: 1 },
});
