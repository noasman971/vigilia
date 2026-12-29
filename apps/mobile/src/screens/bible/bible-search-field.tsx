import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import { RoundButton } from '../../ui/pills';

const MAX_LENGTH = 120;

type BibleSearchFieldProps = {
  readonly value: string;
  readonly onChange: (typed: string) => void;
};

/** Champ de recherche de la Bible : ni correction ni remplissage, on y écrit aussi du latin. */
export function BibleSearchField({ value, onChange }: BibleSearchFieldProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const frame = { backgroundColor: colors.block, borderColor: isFocused ? colors.focus : colors.block };
  return (
    <View style={[styles.field, frame]}>
      <Icon name="search" size={21} color={colors.inkSoft} />
      <TextInput
        autoFocus
        accessibilityLabel="Chercher dans la Bible"
        value={value}
        onChangeText={onChange}
        placeholder="Un mot, ou Jean 1, 14"
        placeholderTextColor={colors.inkSoft}
        allowFontScaling={false}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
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
      {value !== '' && <RoundButton icon="close" label="Effacer" onPress={() => onChange('')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    marginHorizontal: SPACE[4],
    marginBottom: SPACE[3],
    paddingLeft: SPACE[4],
    paddingRight: SPACE[1],
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.round,
  },
  input: { flex: 1, minHeight: TARGET.normal, paddingVertical: SPACE[2], fontFamily: FONT.text },
});
