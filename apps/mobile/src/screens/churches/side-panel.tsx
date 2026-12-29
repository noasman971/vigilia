import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';

/** Largeur de la colonne posée à côté de la carte, sur un écran large. */
export const SIDE_WIDTH = 360;

type SidePanelProps = {
  /** Marge du haut : l'heure et les signes du téléphone. */
  readonly top: number;
  readonly header: ReactNode;
  readonly children: ReactNode;
};

/** Sur un écran large, la liste a sa colonne : rien ne se tire, et la carte reste entière. */
export function SidePanel({ top, header, children }: SidePanelProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.column, { borderColor: colors.hairline, backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + SPACE[4], paddingBottom: SPACE[7] }}
      >
        <View style={styles.header}>{header}</View>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: SIDE_WIDTH, borderLeftWidth: STROKE.hair, borderRightWidth: STROKE.hair },
  header: { paddingBottom: SPACE[3] },
});
