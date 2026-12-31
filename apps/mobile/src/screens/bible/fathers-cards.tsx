import { memo, startTransition, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommentaryNote } from '../../companion/texts';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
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

type FathersCardsProps = {
  readonly notes: readonly CommentaryNote[];
  /** Œuvre de l'app que nomme cet extrait, par le rang de sa note ; `undefined` : aucune. */
  readonly findWork: (rank: number) => string | undefined;
  readonly onOpenWork: (work: string) => void;
};

/** Citations des Pères sur un passage, dans l'ordre du livre. À monter de neuf pour chaque passage. */
export function FathersCards({ notes, findWork, onOpenWork }: FathersCardsProps) {
  const citations = useMemo(() => layoutCitations(notes), [notes]);
  const count = useStagedCount(citations.length);
  return (
    <View style={styles.cards}>
      {citations.slice(0, count).map((citation, index) => (
        <CitationCard key={index} citation={citation} link={findWork(citation.rank)} onOpen={onOpenWork} />
      ))}
    </View>
  );
}

type CitationCardProps = {
  readonly citation: Citation;
  readonly link: string | undefined;
  readonly onOpen: (work: string) => void;
};

/** Une carte : le nom du Père, son ouvrage s'il est connu, son texte. Sans nom, l'alinéa reste hors d'une carte. */
const CitationCard = memo(function CitationCard({ citation, link, onOpen }: CitationCardProps) {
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
        {work !== '' && <WorkName work={work} onPress={link === undefined ? null : () => onOpen(link)} />}
      </View>
      {text}
    </View>
  );
});

/** La carte garde ses blancs ; le doigt a la place autour. */
const HIT_SLOP = 14;

/** Ouvrage d'où vient l'extrait, comme le livre l'écrit. Souligné, il s'ouvre dans l'app. */
function WorkName({ work, onPress }: { readonly work: string; readonly onPress: (() => void) | null }) {
  const name = (
    <AppText
      type="small"
      family={FONT.textItalic}
      tone="inkSoft"
      style={onPress !== null && styles.underlined}
    >
      {work}
    </AppText>
  );
  if (onPress === null) return name;
  return (
    <Touchable
      accessibilityLabel={work}
      accessibilityHint="Ouvre ce livre"
      hitSlop={HIT_SLOP}
      onPress={onPress}
      style={styles.work}
    >
      {name}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  cards: { gap: SPACE[3] },
  card: { gap: SPACE[2], padding: SPACE[4], borderRadius: RADIUS.card },
  work: { alignSelf: 'flex-start', minHeight: 0 },
  underlined: { textDecorationLine: 'underline' },
  unnamed: { paddingHorizontal: SPACE[4], paddingVertical: SPACE[1] },
});
