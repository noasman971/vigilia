import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import type { DisplayBlockOf } from '../../prayer-text/display-blocks';
import { readMassReference } from '../../links/mass-reference';
import { Touchable } from '../../ui/touchable';
import { linkToVulgate } from '../bible/bible-address';
import { useShelf } from '../bible/use-shelf';

/** La ligne garde sa hauteur dans la page ; le doigt a la place autour. */
const HIT_SLOP = 14;

/**
 * Référence au-dessus d'un texte de la messe : elle ouvre la Bible au premier verset. Elle reste telle quelle si elle ne se lit pas avec
 * certitude, ou si aucune Bible de ce téléphone n'a ce livre.
 */
export function MassReference({ block }: { readonly block: DisplayBlockOf<'reference'> }) {
  const router = useRouter();
  const shelf = useShelf();
  const place = readMassReference(block.text);
  const isHere =
    place !== null && shelf?.offered.some(({ countChapters }) => countChapters(place.book) >= place.chapter);
  if (place === null || isHere !== true) return <PrayerBlockView block={block} />;
  return (
    <Touchable
      accessibilityLabel={block.spoken}
      accessibilityLanguage="la"
      accessibilityHint="Ouvre ce passage dans la Bible"
      hitSlop={HIT_SLOP}
      style={styles.reference}
      onPress={() => router.dismissTo(linkToVulgate(place.book, place.chapter, place.verse))}
    >
      <PrayerBlockView block={block} />
    </Touchable>
  );
}

const styles = StyleSheet.create({ reference: { minHeight: 0, minWidth: 0 } });
