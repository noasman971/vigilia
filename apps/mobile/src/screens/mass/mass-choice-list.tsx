import { StyleSheet, View } from 'react-native';
import { useNoteChosenPage } from '../../accessibility/chosen-page';
import { preferences } from '../../preferences/store';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { useMassActions } from './mass-actions';
import type { MassChoice } from './mass-heading';
import { findPlaceInMass, formatMassKey } from './mass-place';

type MassChoiceListProps = { readonly date: string; readonly choices: readonly MassChoice[] };

/** Messes du jour, quand il y en a plusieurs (Noël) : une carte, une ligne par messe. */
export function MassChoiceList({ date, choices }: MassChoiceListProps) {
  const { colors } = useAppTheme();
  return (
    <View
      // Sans style visible, Android ôterait cette vue de l'écran, et le nom du groupe avec elle.
      collapsable={false}
      accessibilityRole="radiogroup"
      accessibilityLabel="Messes de ce jour"
      style={[styles.card, { backgroundColor: colors.block }]}
    >
      {choices.map((choice, index) => (
        <ChoiceButton key={choice.massNumber} date={date} choice={choice} place={index + 1} />
      ))}
    </View>
  );
}

type ChoiceButtonProps = {
  readonly date: string;
  readonly choice: MassChoice;
  /** Rang dans la liste, compté à partir de 1. */
  readonly place: number;
};

function ChoiceButton({ date, choice, place }: ChoiceButtonProps) {
  const { colors, shape } = useAppTheme();
  const { chooseMass } = useMassActions();
  const noteChosenPage = useNoteChosenPage();
  const { massNumber, title, form, isShown } = choice;
  const family = isShown ? FONT.touchStrong : FONT.touch;
  const choose = () => {
    // La messe déjà montrée ne change rien : le lecteur d'écran reste sur son bouton.
    const opensAtTop = findPlaceInMass(preferences, { date, massNumber }, new Date()) === null;
    if (!isShown && opensAtTop) noteChosenPage(formatMassKey({ date, massNumber }));
    chooseMass(massNumber);
  };
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityState={{ checked: isShown }}
      onPress={choose}
      style={[
        styles.choice,
        shape.isVeryNarrow && styles.stackedChoice,
        isShown && { backgroundColor: colors.selected },
      ]}
    >
      <AppText type="label" family={family} numerals="lining">{`${place}.`}</AppText>
      <View style={!shape.isVeryNarrow && styles.title}>
        <AppText type="label" family={family} language="la">
          {title}
        </AppText>
        {form !== null && (
          <AppText type="small" family={FONT.text} tone={isShown ? 'ink' : 'inkSoft'} language="la">
            {form}
          </AppText>
        )}
      </View>
      {isShown && (
        <AppText type="small" family={FONT.text}>
          ici
        </AppText>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: SPACE[3], borderRadius: RADIUS.card, overflow: 'hidden' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[2],
  },
  title: { flex: 1 },
  // Très grand texte : le titre prend toute la largeur, son mot le plus long en a besoin.
  stackedChoice: { flexDirection: 'column', alignItems: 'stretch', gap: SPACE[1] },
});
