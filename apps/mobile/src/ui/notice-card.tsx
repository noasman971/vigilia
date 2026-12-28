import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

/** Encart : un titre court et quelques mots, sur une carte. */
export function NoticeCard({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.block }]}>
      <AppText type="label">{title}</AppText>
      {children}
    </View>
  );
}

/** Rien à montrer : un cadre en tirets, et ce qu'il faut faire. */
export function EmptyCard({ children }: { readonly children: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, styles.empty, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: SPACE[1],
    marginHorizontal: SPACE[4],
    marginTop: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[4],
    borderRadius: RADIUS.card,
  },
  empty: { marginTop: 0, borderWidth: STROKE.contour, borderStyle: 'dashed' },
});
