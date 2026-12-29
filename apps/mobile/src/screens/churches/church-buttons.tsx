import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Church } from '../../churches/church-types';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { PillButton } from '../../ui/pills';

/** Place d'un bouton au texte normal : moins, « Itinéraire » se couperait. */
const BUTTON_WIDTH = 130;

/** Un ou deux boutons d'une église, de même largeur ; l'un sous l'autre si le texte est grand. */
export function ChurchButtons({ children }: { readonly children: ReactNode }) {
  return <View style={styles.line}>{children}</View>;
}

export function ChurchButton(props: Omit<ComponentProps<typeof PillButton>, 'style'>) {
  const { shape } = useAppTheme();
  return <PillButton {...props} style={[styles.button, { flexBasis: BUTTON_WIDTH * shape.fontScale }]} />;
}

/** Page de cette église. */
export function SeeButton({ church }: { readonly church: Church }) {
  const router = useRouter();
  return (
    <ChurchButton
      label="Voir"
      onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: church.id } })}
    />
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[3] },
  button: { flexGrow: 1, flexShrink: 1, minHeight: 50 },
});
