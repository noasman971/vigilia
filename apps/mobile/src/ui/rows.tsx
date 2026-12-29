/** Listes de la maquette : une carte, et des lignes séparées par un filet. */
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT, resolveTypeSize } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { Touchable } from './touchable';

/** Carte qui groupe des lignes. Un enfant vide ne laisse pas de filet. Une ligne qui change de rang reste la même. */
export function RowGroup({ children }: { readonly children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.group, { backgroundColor: colors.block }]}>
      {Children.toArray(children).map((child, index) => (
        <Fragment key={isValidElement(child) ? child.key : index}>
          {index > 0 && <View style={{ height: STROKE.hair, backgroundColor: colors.hairline }} />}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

export type RowProps = {
  readonly title: string;
  readonly titleLanguage?: 'fr' | 'la';
  readonly text?: string;
  readonly textLanguage?: 'fr' | 'la';
  /** Devant les mots : un quantième, une petite gravure. */
  readonly before?: ReactNode;
  /** Après les mots, à la place de la flèche. */
  readonly after?: ReactNode;
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
};

/** Ligne qui se touche : un titre, un mot d'explication, une flèche. */
export function Row(props: RowProps) {
  const { title, titleLanguage, text, textLanguage, before, after, accessibilityLabel, onPress } = props;
  const { colors } = useAppTheme();
  return (
    <Touchable accessibilityLabel={accessibilityLabel} onPress={onPress} style={styles.row}>
      {before}
      <View style={styles.words}>
        <AppText type="label" language={titleLanguage}>
          {title}
        </AppText>
        {text !== undefined && text !== '' && (
          <AppText type="small" family={FONT.text} tone="inkSoft" language={textLanguage}>
            {text}
          </AppText>
        )}
      </View>
      {after === undefined ? <Icon name="right" size={20} color={colors.inkSoft} /> : after}
    </Touchable>
  );
}

/** Largeur du quantième : « 25 » tient sur une ligne, même en grand texte. */
const DATE_WIDTH = 44;
const TWO_DIGITS_EM = 1.25;

/** Quantième devant une ligne : « 25 », et sa pastille ou son mois dessous. */
export function RowDate({ day, children }: { readonly day: number; readonly children?: ReactNode }) {
  const { shape } = useAppTheme();
  const { fontSize } = resolveTypeSize('lead', shape.fontScale, shape.width);
  return (
    <View style={[styles.date, { width: Math.max(DATE_WIDTH, fontSize * TWO_DIGITS_EM) }]}>
      <AppText type="lead" family={FONT.touchStrong}>
        {String(day)}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    minHeight: 62,
    paddingVertical: SPACE[2],
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 2 },
  date: { alignItems: 'center', gap: SPACE[1] },
});
