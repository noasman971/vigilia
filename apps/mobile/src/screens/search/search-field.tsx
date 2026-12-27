import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import { PAGE_MARGIN } from '../../ui/page';
import { RoundButton } from '../../ui/pills';

/** Une recherche tient largement dedans ; un paragraphe collé, non. */
const MAX_LENGTH = 120;

type SearchFieldProps = {
  readonly ref?: Ref<TextInputInstance>;
  readonly value: string;
  /** Dit par le lecteur d'écran. */
  readonly label?: string;
  readonly placeholder?: string;
  readonly onChange: (typed: string) => void;
  readonly onClear: () => void;
};

/** Champ de recherche, en pastille. Ni correction ni remplissage : on y écrit du latin. */
export function SearchField(props: SearchFieldProps) {
  const {
    ref,
    value,
    label = 'Chercher dans les textes de la messe',
    placeholder = 'Un mot, une fête, une prière',
    onChange,
    onClear,
  } = props;
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const frame = { backgroundColor: colors.block, borderColor: isFocused ? colors.rubric : colors.block };
  return (
    <View style={[styles.frame, frame]}>
      <Icon name="search" color={colors.inkSoft} />
      <TextInput
        ref={ref}
        autoFocus
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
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
        <RoundButton icon="close" label="Effacer la recherche" color={colors.inkSoft} onPress={onClear} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[2],
    paddingLeft: SPACE[4],
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.round,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    minHeight: TARGET.normal,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    fontFamily: FONT.text,
  },
});
