import { StyleSheet, View, type TextStyle } from 'react-native';
import type { Sentence } from '../../books/sentences';
import { ReadParagraph } from '../../listening/read-aloud-context';
import { markReadRuns, nameFrenchParagraph } from '../../listening/spoken-text';
import { DropCapParagraph } from '../../prayer-text/drop-cap-paragraph';
import { FACES } from '../../prayer-text/font-metrics.generated';
import { measureRuns } from '../../prayer-text/line-breaker';
import { PrayerBlock } from '../../prayer-text/prayer-block';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { RunText } from '../../prayer-text/run-text';
import { canOpenWithDropCap, RUN_STYLES, type PrayerRun, type RunStyle } from '../../prayer-text/runs';
import { SIGNED_INDENT_EM, SignedLine } from '../../prayer-text/signed-line';
import { CaptionLine, ConsecrationText, RubricParagraph } from '../../prayer-text/text-lines';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, STROKE } from '../../theme/tokens';
import type { CompanionBlock } from './accompany';
import { readFrenchRuns } from './companion-text';

type BlockOf<Kind extends CompanionBlock['kind']> = Extract<CompanionBlock, { kind: Kind }>;

/** Corps des notes, en part de celui du texte prié, et leur interligne. */
const NOTE = { sizeRatio: 0.88, leading: 1.36, explanationLeading: 1.42 } as const;
const POSTURE = { sizeRatio: 0.8, leading: 1.2 } as const;
/** Une traduction sous son latin : plus douce, et au retrait d'une ligne signée. */
const SOFT: RunStyle = { ...RUN_STYLES.text, tone: 'inkSoft' };
const PARAGRAPH_SPACE_EM = 0.14;
/** La maquette ouvre un texte français seul par une capitale de trois lignes. */
const FRENCH_CAP = { lines: 3, tone: 'dropCap' } as const;

/** Ce que la bibliothèque ajoute au latin : traduction, attitude, geste, note, prière. */
export function CompanionBlockView({ block }: { readonly block: CompanionBlock }) {
  const { size, width } = usePrayerMetrics();
  return (
    <PrayerBlock
      spoken={block.spoken}
      language={block.kind === 'addedPrayer' && block.text === null ? 'la' : 'fr'}
      style={{ marginTop: block.spaceBefore * size, width }}
    >
      <CompanionContent block={block} />
    </PrayerBlock>
  );
}

function CompanionContent({ block }: { readonly block: CompanionBlock }) {
  const { colors } = useAppTheme();
  switch (block.kind) {
    case 'french':
      return <FrenchText block={block} />;
    case 'posture':
      return <PosturePill text={block.text} />;
    case 'gesture':
      return (
        <View style={[styles.gesture, { backgroundColor: colors.block }]}>
          <NoteText text={block.text} base={{ face: 'semiBold', tone: 'ink' }} leading={NOTE.leading} />
        </View>
      );
    case 'explanation':
      return (
        <NoteText
          text={block.text}
          base={{ face: 'italic', tone: 'inkSoft' }}
          leading={NOTE.explanationLeading}
          hasLeaf
        />
      );
    case 'serverCue':
      return (
        <View style={[styles.serverCue, { borderColor: colors.rubric }]}>
          <NoteText
            text={`{Servant.} ${block.text}`}
            base={{ face: 'regular', tone: 'ink' }}
            leading={NOTE.leading}
          />
        </View>
      );
    case 'frenchRubric':
      return <RubricParagraph runs={readFrenchRuns(block.text, RUN_STYLES.rubric)} />;
    case 'addedPrayer':
      return (
        <>
          {block.latin !== null && <RunText runs={readFrenchRuns(block.latin)} />}
          {block.text !== null && <SoftText text={block.text} isSoft={block.latin !== null} isFirst />}
        </>
      );
  }
}

/** Traduction : seule, elle prend la forme du latin ; dessous, elle s'efface un peu. */
function FrenchText({ block }: { readonly block: BlockOf<'french'> }) {
  const { size } = usePrayerMetrics();
  const { form, sign, paragraphs, isAlone } = block;
  const indent = form === 'signed' && !isAlone ? SIGNED_INDENT_EM * size : 0;
  return paragraphs.map((text, index) => (
    <ReadParagraph
      key={index}
      place={nameFrenchParagraph(block.id, index)}
      length={text.length}
      style={{ marginLeft: indent, marginTop: index === 0 ? 0 : PARAGRAPH_SPACE_EM * size }}
    >
      {(read) =>
        isAlone ? (
          <LoneParagraph {...{ form, text, read }} sign={index === 0 ? sign : null} isFirst={index === 0} />
        ) : (
          <SoftText {...{ form, text, read }} isSoft isFirst={index === 0} />
        )
      }
    </ReadParagraph>
  ));
}

type LoneParagraphProps = Pick<BlockOf<'french'>, 'form' | 'sign'> & {
  readonly text: string;
  readonly isFirst: boolean;
  /** Phrase que la voix lit ; `null` : aucune. */
  readonly read: Sentence | null;
};

function LoneParagraph({ form, sign, text, isFirst, read }: LoneParagraphProps) {
  const runs = markReadRuns(readFrenchRuns(text), read);
  if (form === 'signed' && sign !== null) return <SignedLine sign={sign} runs={runs} />;
  if (form === 'cap' && isFirst && canOpenWithDropCap(runs))
    return <DropCapParagraph runs={runs} cap={FRENCH_CAP} />;
  if (form === 'consecration')
    return <ConsecrationText runs={readFrenchRuns(text, RUN_STYLES.consecration)} />;
  if (form === 'caption') return <CaptionLine runs={readFrenchRuns(text, RUN_STYLES.caption)} />;
  return <RunText runs={runs} />;
}

type SoftTextProps = {
  readonly text: string;
  readonly isSoft: boolean;
  readonly isFirst: boolean;
  readonly form?: BlockOf<'french'>['form'];
  /** Phrase que la voix lit. */
  readonly read?: Sentence | null;
};

function SoftText({ text, isSoft, form = 'text', read = null }: SoftTextProps) {
  if (form === 'caption') return <CaptionLine runs={readFrenchRuns(text, RUN_STYLES.caption)} />;
  if (form === 'consecration') {
    const base: RunStyle = { ...RUN_STYLES.consecration, tone: 'inkSoft' };
    return <RunText runs={readFrenchRuns(text, base)} base={base} leading={1.5} style={styles.centered} />;
  }
  const base = isSoft ? SOFT : RUN_STYLES.text;
  return <RunText runs={markReadRuns(readFrenchRuns(text, base), read)} base={base} />;
}

type NoteTextProps = {
  readonly text: string;
  readonly base: RunStyle;
  readonly leading: number;
  /** Vrai : une feuille rouge ouvre la note. */
  readonly hasLeaf?: boolean;
};

function NoteText({ text, base, leading, hasLeaf = false }: NoteTextProps) {
  const style: RunStyle = { ...base, sizeRatio: NOTE.sizeRatio };
  const leaf: PrayerRun[] = hasLeaf ? [{ ...style, face: 'regular', tone: 'rubric', text: '❧ ' }] : [];
  return <RunText runs={[...leaf, ...readFrenchRuns(text, style)]} base={style} leading={leading} />;
}

/** « À genoux », « Debout », « Assis » : à partir d'ici. */
function PosturePill({ text }: { readonly text: string }) {
  const { size } = usePrayerMetrics();
  const { colors } = useAppTheme();
  const base: RunStyle = { face: 'medium', tone: 'inkSoft', sizeRatio: POSTURE.sizeRatio };
  const room = size * POSTURE.sizeRatio;
  const place = { paddingHorizontal: room * 0.8, paddingVertical: room * 0.25, borderColor: colors.hairline };
  const runs = [{ ...base, text }];
  // Android arrondit la largeur d'un texte court et coupait « À genoux » en deux lignes : lui en donner un peu plus.
  const oneLine: TextStyle = {
    textAlign: 'center',
    minWidth: Math.ceil(measureRuns(runs, FACES) * size) + 4,
  };
  return (
    <View style={[styles.posture, place]}>
      <RunText runs={runs} base={base} leading={POSTURE.leading} style={oneLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  gesture: { borderRadius: RADIUS.medium, paddingVertical: 9, paddingHorizontal: 14 },
  serverCue: {
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.medium,
    paddingVertical: 8,
    paddingHorizontal: 13,
  },
  posture: { alignSelf: 'flex-start', borderWidth: STROKE.hair, borderRadius: RADIUS.round },
  centered: { textAlign: 'center' },
});
