import type { DisplayBlock } from './display-blocks';
import { DropCapParagraph } from './drop-cap-paragraph';
import { LegendText } from './legend-text';
import { MissingPassage } from './missing-passage';
import { NatureWord } from './nature-word';
import { PartHeading } from './part-heading';
import { PrayerBlock } from './prayer-block';
import { usePrayerMetrics } from './prayer-metrics';
import { RunText } from './run-text';
import { PASSION_VOICES_TEXT } from './sign-legend';
import { PsalmVerse, SignedLine } from './signed-line';
import { CaptionLine, ConsecrationText, ReferenceLine, RubricParagraph, SectionHeading } from './text-lines';
import { HangingText } from './zoned-text';

/** Blocs dont la phrase dite est française ; les autres se disent en latin. */
const FRENCH_KINDS: ReadonlySet<DisplayBlock['kind']> = new Set(['nature', 'voiceLegend', 'missing']);

const selectSpokenLanguage = (block: DisplayBlock): 'fr' | 'la' =>
  FRENCH_KINDS.has(block.kind) || (block.kind === 'heading' && block.language === 'fr') ? 'fr' : 'la';

/**
 * Un bloc de texte prié. Sans marge ni fond : la page pose les marges, et la lueur de la partie lue passe
 * derrière. Les signes débordent à gauche, dans `marginIn` : aucun parent ne doit couper ce qui dépasse.
 */
export function PrayerBlockView({ block }: { readonly block: DisplayBlock }) {
  const { size, width } = usePrayerMetrics();
  if (block.kind === 'partTitle') return <PartHeading block={block} />;
  return (
    <PrayerBlock
      spoken={block.spoken}
      language={selectSpokenLanguage(block)}
      isHeading={block.kind === 'heading'}
      style={{ marginTop: block.spaceBefore * size, width }}
    >
      <PrayerContent block={block} />
    </PrayerBlock>
  );
}

type PrayerContentProps = { readonly block: Exclude<DisplayBlock, { kind: 'partTitle' }> };

function PrayerContent({ block }: PrayerContentProps) {
  switch (block.kind) {
    case 'text':
      return <RunText runs={block.runs} />;
    case 'dropCap':
      return <DropCapParagraph runs={block.runs} cap={block.cap} />;
    case 'signed':
      return <SignedLine sign={block.sign} runs={block.runs} />;
    case 'psalmVerse':
      return <PsalmVerse number={block.number} runs={block.runs} />;
    case 'stanza':
      return block.lines.map(({ sign, runs }, index) =>
        sign === null ? (
          <HangingText key={index} runs={runs} />
        ) : (
          <SignedLine key={index} sign={sign} runs={runs} isHanging />
        ),
      );
    case 'rubric':
      return <RubricParagraph runs={block.runs} />;
    case 'reference':
      return <ReferenceLine text={block.text} nature={block.nature} />;
    case 'caption':
      return <CaptionLine runs={block.runs} />;
    case 'heading':
      return <SectionHeading text={block.text} latinTitle={block.latinTitle} />;
    case 'consecration':
      return <ConsecrationText runs={block.runs} />;
    case 'nature':
      return <NatureWord nature={block.nature} />;
    case 'voiceLegend':
      return <LegendText text={PASSION_VOICES_TEXT} />;
    case 'missing':
      return <MissingPassage name={block.name} />;
  }
}
