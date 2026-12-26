import type { JSX } from 'react';
import { StyleSheet } from 'react-native';
import type { TranslationChoice } from '../../preferences/settings';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import {
  OmissionLine,
  PageNote,
  PreviousVersionRow,
  SourceLink,
  TranslationNote,
} from '../../reading/page-lines';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { useMassActions } from './mass-actions';
import type { MassScreenBlock } from './mass-blocks';
import { MassEngraving } from './mass-engraving';
import { MassHeadingView } from './mass-heading-view';
import { MassPartHeading } from './mass-part-heading';

/** Rend un bloc de la page. Fonction du module : la même à chaque rendu, sinon 300 blocs se redessinent. */
export function renderMassBlock(block: MassScreenBlock): JSX.Element {
  switch (block.kind) {
    case 'previousVersion':
      return <PreviousVersionRow />;
    case 'massHeading':
      return <MassHeadingView heading={block.heading} />;
    case 'translationNote':
      return <MassTranslationNote language={block.language} />;
    case 'liturgicalActionNote':
      return <PageNote text="Ce jour-là, l’action liturgique tient lieu de l’ordinaire de la messe." />;
    case 'partTitle':
      return <MassPartHeading block={block} />;
    case 'engraving':
      return <MassEngraving block={block} />;
    case 'omission':
      return <OmissionLine block={block} />;
    case 'source':
      return <MassSourceLink partId={block.partId} title={block.title} />;
    case 'fold':
      return <FoldButton isOpen={block.isOpen} />;
    default:
      return <PrayerBlockView block={block} />;
  }
}

/** Traduction demandée, mais absente. */
function MassTranslationNote({ language }: { readonly language: TranslationChoice }) {
  const { showLatinOnly } = useMassActions();
  return <TranslationNote language={language} onShowLatinOnly={showLatinOnly} />;
}

function MassSourceLink({ partId, title }: { readonly partId: string; readonly title: string }) {
  const { openSource } = useMassActions();
  return <SourceLink title={title} onPress={() => openSource(partId)} />;
}

/** Prières après la messe basse, repliées au départ. */
function FoldButton({ isOpen }: { readonly isOpen: boolean }) {
  const { colors } = useAppTheme();
  const { toggleFold } = useMassActions();
  return (
    <Touchable
      accessibilityState={{ expanded: isOpen }}
      onPress={toggleFold}
      style={[styles.fold, { backgroundColor: colors.block }]}
    >
      <AppText type="label" style={styles.foldWords}>
        Lire ces prières
      </AppText>
      <Icon name={isOpen ? 'up' : 'down'} size={20} color={colors.inkSoft} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    marginTop: SPACE[1],
    marginBottom: SPACE[4],
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.card,
  },
  foldWords: { flexGrow: 1, flexShrink: 1 },
});
