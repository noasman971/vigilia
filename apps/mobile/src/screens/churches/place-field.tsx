import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import { PAGE_MARGIN } from '../../ui/page';
import { RoundButton } from '../../ui/pills';

const MAX_LENGTH = 80;

type PlaceFieldProps = {
  /** Lieu d'où l'on cherche, écrit tant qu'on ne tape rien ; sans lieu, ce qu'on peut taper. */
  readonly placeName: string;
  readonly value: string;
  readonly onChange: (typed: string) => void;
  /** « Autour de moi » : cherche depuis la position du téléphone. */
  readonly onLocate: () => void;
};

/** Champ du lieu : une ville, un code postal, une église. */
export function PlaceField({ placeName, value, onChange, onLocate }: PlaceFieldProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const frame = { backgroundColor: colors.block, borderColor: isFocused ? colors.rubric : colors.block };
  return (
    <View style={styles.line}>
      <View style={[styles.frame, frame]}>
        <Icon name="search" color={colors.inkSoft} />
        <TextInput
          accessibilityLabel="Ville, code postal ou église"
          value={value}
          onChangeText={onChange}
          placeholder={placeName}
          placeholderTextColor={isFocused ? colors.inkSoft : colors.ink}
          allowFontScaling={false}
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
        {value !== '' && (
          <RoundButton icon="close" label="Effacer" color={colors.inkSoft} onPress={() => onChange('')} />
        )}
      </View>
      <RoundButton icon="target" label="Autour de moi" isOnBlock onPress={onLocate} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[2],
  },
  frame: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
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
