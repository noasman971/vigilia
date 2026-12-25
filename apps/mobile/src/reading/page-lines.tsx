/** Lignes de l'app dans une page de lecture, autour du texte prié : note, omission, lien « Source ». */
import { StyleSheet, View } from 'react-native';
import type { TranslationChoice } from '../preferences/settings';
import type { OmissionBlock } from '../prayer-text/placed-lines';
import { usePrayerMetrics } from '../prayer-text/prayer-metrics';
import { PreviousVersionNotice } from '../screens/installation/previous-version-notice';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { LinkButton } from '../ui/button';
import { Touchable } from '../ui/touchable';
import { useReadingColumn } from './use-reading-column';

/** Encart « textes de la version précédente ». Il garde les marges d'un écran : il sort de la colonne du texte. */
export function PreviousVersionRow() {
  const { paddingLeft, paddingRight } = useReadingColumn();
  return (
    <View style={[styles.previousVersion, { marginLeft: -paddingLeft, marginRight: -paddingRight }]}>
      <PreviousVersionNotice />
    </View>
  );
}

/** Phrase de l'app, en tête d'une page. */
export function PageNote({ text }: { readonly text: string }) {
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

type TranslationNoteProps = {
  readonly language: TranslationChoice;
  readonly onShowLatinOnly: () => void;
};

/** Traduction demandée mais absente : dit une fois, en tête, et jamais à chaque paragraphe. */
export function TranslationNote({ language, onShowLatinOnly }: TranslationNoteProps) {
  return (
    <View>
      <PageNote text={TRANSLATION_TEXTS[language]} />
      {language === 'both' && (
        <LinkButton label="Afficher le latin seul" onPress={onShowLatinOnly} style={styles.latinOnly} />
      )}
    </View>
  );
}

/** Ce qui ne se dit pas, à sa place : au milieu, en italique, pour ne pas se lire comme le texte. */
export function OmissionLine({ block }: { readonly block: OmissionBlock }) {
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

type SourceLinkProps = { readonly title: string; readonly onPress: () => void };

/** Lien « Source », au bout d'une partie. */
export function SourceLink({ title, onPress }: SourceLinkProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable accessibilityLabel={`Source : ${title}`} onPress={onPress} style={styles.source}>
      <View style={[styles.sourceWord, { borderColor: colors.contour }]}>
        <AppText type="small" family={FONT.textItalic} tone="inkSoft">
          Source
        </AppText>
      </View>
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
});
