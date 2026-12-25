import type { JSX } from 'react';
import { StyleSheet, View } from 'react-native';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { usePrayerMetrics } from '../../prayer-text/prayer-metrics';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { LinkButton } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { PreviousVersionNotice } from '../installation/previous-version-notice';
import { useMassActions } from './mass-actions';
import type { MassScreenBlock, TranslationChoice } from './mass-blocks';
import { MassHeadingView } from './mass-heading-view';
import type { OmissionBlock } from './mass-page';

/** Rend un bloc de la page. Fonction du module : la même à chaque rendu, sinon 300 blocs se redessinent. */
export function renderMassBlock(block: MassScreenBlock): JSX.Element {
  switch (block.kind) {
    case 'previousVersion':
      return <PreviousVersionRow />;
    case 'massHeading':
      return <MassHeadingView heading={block.heading} />;
    case 'translationNote':
      return <TranslationNote language={block.language} />;
    case 'liturgicalActionNote':
      return <Note text="Ce jour-là, l’action liturgique tient lieu de l’ordinaire de la messe." />;
    case 'omission':
      return <OmissionLine block={block} />;
    case 'source':
      return <SourceLink partId={block.partId} title={block.title} />;
    case 'fold':
      return <FoldButton isOpen={block.isOpen} />;
    default:
      return <PrayerBlockView block={block} />;
  }
}

/** L'encart garde les marges d'un écran : il sort de la colonne du texte. */
function PreviousVersionRow() {
  const { paddingLeft, paddingRight } = useReadingColumn();
  return (
    <View style={[styles.previousVersion, { marginLeft: -paddingLeft, marginRight: -paddingRight }]}>
      <PreviousVersionNotice />
    </View>
  );
}

function Note({ text }: { readonly text: string }) {
  return (
    <AppText type="ui" family={FONT.text} numerals="oldstyle" style={styles.note}>
      {text}
    </AppText>
  );
}

const TRANSLATION_TEXTS: Readonly<Record<TranslationChoice, string>> = {
  french: 'Ce texte n’est pas encore traduit : voici le latin.',
  both: 'Les traductions françaises arrivent plus tard. Le latin est complet.',
};

/** Traduction demandée mais absente : dit une fois, en tête, et jamais à chaque paragraphe. */
function TranslationNote({ language }: { readonly language: TranslationChoice }) {
  const { showLatinOnly } = useMassActions();
  return (
    <View>
      <Note text={TRANSLATION_TEXTS[language]} />
      {language === 'both' && (
        <LinkButton label="Afficher le latin seul" onPress={showLatinOnly} style={styles.latinOnly} />
      )}
    </View>
  );
}

/** Ce qui ne se dit pas, à sa place : au milieu, en italique, pour ne pas se lire comme le texte. */
function OmissionLine({ block }: { readonly block: OmissionBlock }) {
  const { size } = usePrayerMetrics();
  return (
    <AppText
      type="ui"
      family={FONT.textItalic}
      tone="inkSoft"
      accessibilityLabel={block.spoken}
      style={[styles.omission, { marginTop: block.spaceBefore * size }]}
    >
      {block.text}
    </AppText>
  );
}

type SourceLinkProps = { readonly partId: string; readonly title: string };

/** Lien « Source », au bout d'une partie. */
function SourceLink({ partId, title }: SourceLinkProps) {
  const { colors } = useAppTheme();
  const { openSource } = useMassActions();
  return (
    <Touchable
      accessibilityLabel={`Source : ${title}`}
      onPress={() => openSource(partId)}
      style={styles.source}
    >
      <View style={[styles.sourceWord, { borderColor: colors.contour }]}>
        <AppText type="small" family={FONT.textItalic} tone="inkSoft">
          Source
        </AppText>
      </View>
    </Touchable>
  );
}

/** Prières après la messe basse, repliées au départ. */
function FoldButton({ isOpen }: { readonly isOpen: boolean }) {
  const { colors } = useAppTheme();
  const { toggleFold } = useMassActions();
  return (
    <Touchable
      accessibilityState={{ expanded: isOpen }}
      onPress={toggleFold}
      style={[styles.fold, { borderColor: colors.hairline }]}
    >
      <AppText type="ui">Lire ces prières</AppText>
      <Icon name={isOpen ? 'up' : 'down'} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  previousVersion: { marginBottom: SPACE[3] },
  note: { marginTop: SPACE[5] },
  latinOnly: { alignSelf: 'flex-start' },
  omission: { textAlign: 'center' },
  source: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
    marginTop: SPACE[1],
    marginRight: -SPACE[2],
    paddingHorizontal: SPACE[2],
  },
  sourceWord: { borderBottomWidth: STROKE.hair },
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    marginTop: SPACE[2],
    marginBottom: SPACE[4],
    borderTopWidth: STROKE.hair,
    borderBottomWidth: STROKE.hair,
  },
});
