import { memo, startTransition, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommentaryNote } from '../../companion/texts';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { layoutCitations, type Citation } from './commentary-text';
import { CommentaryView } from './commentary-view';

/** Un passage a jusqu'à 74 alinéas : les premiers montent avec la feuille, les autres par paquets, sans la figer. */
const STAGE = { first: 6, step: 6, pause: 40 } as const;

/** Nombre de cartes à dessiner : il grandit jusqu'au total. */
function useStagedCount(total: number): number {
  const [count, setCount] = useState<number>(STAGE.first);
  useEffect(() => {
    if (count >= total) return undefined;
    const timer = setTimeout(
      () => startTransition(() => setCount((shown) => shown + STAGE.step)),
      STAGE.pause,
    );
    return () => clearTimeout(timer);
  }, [count, total]);
  return count;
}

/** Citations des Pères sur un passage, dans l'ordre du livre. À monter de neuf pour chaque passage. */
export function FathersCards({ notes }: { readonly notes: readonly CommentaryNote[] }) {
  const citations = useMemo(() => layoutCitations(notes), [notes]);
  const count = useStagedCount(citations.length);
  return (
    <View style={styles.cards}>
      {citations.slice(0, count).map((citation, index) => (
        <CitationCard key={index} citation={citation} />
      ))}
    </View>
  );
}

/** Une carte : le nom du Père, son ouvrage s'il est connu, son texte. Sans nom, l'alinéa reste hors d'une carte. */
const CitationCard = memo(function CitationCard({ citation }: { readonly citation: Citation }) {
  const { author, work, paragraphs } = citation;
  const { colors } = useAppTheme();
  const text = <CommentaryView blocks={paragraphs.map((pieces) => ({ isHeading: false, pieces }))} />;
  if (author === '') return <View style={styles.unnamed}>{text}</View>;
  return (
    <View style={[styles.card, { backgroundColor: colors.block }]}>
      <View>
        <AppText type="ui" family={FONT.titleSemiBold} heading>
          {author}
        </AppText>
        {work !== '' && (
          <AppText type="small" family={FONT.textItalic} tone="inkSoft">
            {work}
          </AppText>
        )}
      </View>
      {text}
    </View>
  );
});

const styles = StyleSheet.create({
  cards: { gap: SPACE[3] },
  card: { gap: SPACE[2], padding: SPACE[4], borderRadius: RADIUS.card },
  unnamed: { paddingHorizontal: SPACE[4], paddingVertical: SPACE[1] },
});
