import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';

type NumberedStepsProps = {
  readonly steps: readonly { readonly title: string; readonly text: string }[];
  /** Entoure les mots d'une étape. */
  readonly renderWords?: (words: ReactNode, index: number) => ReactNode;
};

const keepWords = (words: ReactNode): ReactNode => words;

/** Étapes : un grand chiffre rouge, un titre et une phrase. */
export function NumberedSteps({ steps, renderWords = keepWords }: NumberedStepsProps) {
  return (
    <View style={styles.steps}>
      {steps.map(({ title, text }, index) => (
        <View key={title} style={styles.step}>
          <AppText type="day" family={FONT.display} tone="rubric" numerals="oldstyle" style={styles.number}>
            {String(index + 1)}
          </AppText>
          <View style={styles.words}>
            {renderWords(
              <>
                <AppText type="label">{title}</AppText>
                <AppText type="ui" family={FONT.text}>
                  {text}
                </AppText>
              </>,
              index,
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { paddingHorizontal: SPACE[5] },
  step: { flexDirection: 'row', paddingVertical: SPACE[3] },
  number: { width: 40 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
