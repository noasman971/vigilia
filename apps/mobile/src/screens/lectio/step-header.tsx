import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useGoBack } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { layStepNames } from './step-names';

type StepHeaderProps = {
  /** « Lire », « Méditer »… */
  readonly names: readonly string[];
  /** Rang du temps où l'on est, à partir de 0. */
  readonly step: number;
  readonly onStep: (step: number) => void;
};

/** Jusqu'à quatre temps, des colonnes égales suffisent à « Contempler ». */
const EQUAL_COLUMNS = 4;

/** Les temps de la prière en haut de la page : ceux qui sont passés ont leur trait rouge. */
export function StepHeader({ names, step, onStep }: StepHeaderProps) {
  const { colors, shape } = useAppTheme();
  const goBack = useGoBack();
  // En grand texte, chaque temps prend la largeur de son nom.
  const { fontSize } = resolveTypeSize('tab', shape.fontScale, shape.width);
  const { size, isBelowArrow } = layStepNames(names, shape.width, fontSize);
  const isAsWideAsItsName = shape.isNarrow || names.length > EQUAL_COLUMNS;
  return (
    <View style={[styles.header, isBelowArrow && styles.stacked]}>
      <RoundButton icon="arrowLeft" label="Retour" onPress={goBack} />
      <View style={[styles.names, !isBelowArrow && styles.besideArrow]}>
        {names.map((name, index) => (
          <Touchable
            key={name}
            accessibilityLabel={name}
            accessibilityState={{ selected: index === step }}
            onPress={() => onStep(index)}
            style={[styles.step, isAsWideAsItsName && styles.asWideAsItsName]}
          >
            <AppText
              type="tab"
              family={index === step ? FONT.titleBold : FONT.touch}
              tone={index <= step ? 'ink' : 'inkSoft'}
              style={[styles.name, { fontSize: size }]}
            >
              {name}
            </AppText>
            <View
              style={[styles.line, { backgroundColor: index <= step ? colors.rubric : colors.hairline }]}
            />
          </Touchable>
        ))}
      </View>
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
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  names: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: SPACE[1] },
  besideArrow: { flex: 1 },
  step: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[1] },
  asWideAsItsName: { flexBasis: 'auto' },
  name: { textAlign: 'center' },
  line: { height: 4, borderRadius: RADIUS.round },
});
