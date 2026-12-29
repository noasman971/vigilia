import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { MISSING_PASSAGE_TEXT } from './display-blocks';

type MissingPassageProps = {
  /** Ce qui manque (« Graduel »), quand un autre texte de la même partie suit. */
  readonly name?: string | undefined;
};

/** À la place d'un texte que la base n'a pas : un trou se dit, il ne se devine pas. */
export function MissingPassage({ name }: MissingPassageProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.box, { borderColor: colors.hairline }]}>
      {name !== undefined && (
        <AppText type="ui" family={FONT.textItalic} style={styles.text}>
          {name}
        </AppText>
      )}
      <AppText type="ui" family={FONT.text} textBreakStrategy="balanced" style={styles.text}>
        {MISSING_PASSAGE_TEXT}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderTopWidth: STROKE.hair, borderBottomWidth: STROKE.hair, paddingVertical: SPACE[4] },
  text: { textAlign: 'center' },
});
