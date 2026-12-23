import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';

/** Une recherche tient largement dedans ; un paragraphe collé, non. */
const MAX_LENGTH = 120;
/** Largeur en dessous de laquelle le champ passe sous « Retour », en dp à 100 %. */
const SMALLEST_WIDTH = 190;

type SearchFieldProps = {
  readonly ref?: Ref<TextInputInstance>;
  readonly value: string;
  readonly onChange: (typed: string) => void;
  readonly onClear: () => void;
};

/** Champ de recherche, dans la barre du bas. Ni correction ni remplissage : on y écrit du latin. */
export function SearchField({ ref, value, onChange, onClear }: SearchFieldProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const frame = {
    flexBasis: SMALLEST_WIDTH * shape.fontScale,
    backgroundColor: colors.blockLit,
    borderColor: isFocused ? colors.focus : colors.contour,
  };
  return (
    <View style={[styles.frame, frame]}>
      <TextInput
        ref={ref}
        autoFocus
        accessibilityLabel="Chercher dans les textes de la messe"
        value={value}
        onChangeText={onChange}
        placeholder="Chercher un texte"
        placeholderTextColor={colors.inkSoft}
        allowFontScaling={false}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        // Téléphone couché, Android ouvrirait son propre champ plein écran, par-dessus les résultats.
        disableFullscreenUI
        enterKeyHint="search"
        importantForAutofill="no"
        keyboardAppearance={name === 'light' ? 'light' : 'dark'}
        maxLength={MAX_LENGTH}
        selectionColor={colors.focus}
        spellCheck={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { fontSize, color: colors.ink }]}
      />
      {value !== '' && (
        <Touchable accessibilityLabel="Effacer la recherche" onPress={onClear} style={styles.clear}>
          <AppText type="small" tone="inkSoft">
            Effacer
          </AppText>
        </Touchable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    alignItems: 'center',
    marginHorizontal: SPACE[3],
    marginVertical: SPACE[2],
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    minHeight: TARGET.normal,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    fontFamily: FONT.textMedium,
  },
  clear: { alignItems: 'center', paddingHorizontal: SPACE[3] },
});
