import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useGoBack } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { LECTIO_STEPS } from './lectio-words';

type StepHeaderProps = {
  /** De 0 à 3 : lire, méditer, prier, contempler. */
  readonly step: number;
  readonly onStep: (step: number) => void;
};

/** Les quatre temps en haut de la page : ceux qui sont passés ont leur trait rouge. */
export function StepHeader({ step, onStep }: StepHeaderProps) {
  const { colors } = useAppTheme();
  const goBack = useGoBack();
  return (
    <View style={styles.header}>
      <RoundButton icon="arrowLeft" label="Retour" onPress={goBack} />
      {LECTIO_STEPS.map((name, index) => (
        <Touchable
          key={name}
          accessibilityLabel={name}
          accessibilityState={{ selected: index === step }}
          onPress={() => onStep(index)}
          style={styles.step}
        >
          <AppText
            type="tab"
            family={index === step ? FONT.titleBold : FONT.touch}
            tone={index <= step ? 'ink' : 'inkSoft'}
            style={styles.name}
          >
            {name}
          </AppText>
          <View style={[styles.line, { backgroundColor: index <= step ? colors.rubric : colors.hairline }]} />
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
    paddingLeft: SPACE[2],
    paddingRight: SPACE[4],
    paddingVertical: SPACE[2],
  },
  step: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[1] },
  name: { textAlign: 'center' },
  line: { height: 4, borderRadius: RADIUS.round },
});
