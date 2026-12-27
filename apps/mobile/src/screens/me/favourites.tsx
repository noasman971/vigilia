import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findPrayer } from '../../companion/texts';
import { useDevotions, useRosaries } from '../../companion/use-texts';
import { usePersonal } from '../../personal/use-personal';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Row, RowGroup } from '../../ui/rows';
import { listFavouriteRows, nameMoment } from './favourite-rows';

const SHORT_LENGTH = 5;

/** Favoris : les cinq derniers, puis tous à la demande. */
export function Favourites() {
  const router = useRouter();
  const [isWhole, setWhole] = useState(false);
  const devotions = useDevotions();
  const rosaries = useRosaries();
  const nameCompanion = (id: string) =>
    nameMoment(id) ??
    rosaries?.rosaries.find((rosary) => id === `chapelet/${rosary.id}`)?.title ??
    findPrayer(devotions, id)?.title ??
    null;
  const rows = listFavouriteRows(usePersonal().favourites, nameCompanion);
  if (rows.length === 0) {
    return <EmptyNote>Touchez le cœur en haut d’une prière pour la retrouver ici.</EmptyNote>;
  }
  const isCut = !isWhole && rows.length > SHORT_LENGTH;
  return (
    <RowGroup>
      {(isCut ? rows.slice(0, SHORT_LENGTH) : rows).map(({ key, title, text, href }) => (
        <Row key={key} title={title} text={text} onPress={() => router.navigate(href)} />
      ))}
      {isCut && <Row title={`Voir les ${rows.length} favoris`} after={null} onPress={() => setWhole(true)} />}
    </RowGroup>
  );
}

/** Quelques mots dans un cadre en pointillé, à la place d'une liste vide. */
function EmptyNote({ children }: { readonly children: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.hairline }]}>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: {
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderWidth: STROKE.contour,
    borderStyle: 'dashed',
    borderRadius: RADIUS.card,
  },
});
