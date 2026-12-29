import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { Icon } from '../../ui/icon';
import { PAGE_MARGIN } from '../../ui/page';
import { RoundButton } from '../../ui/pills';

const MAX_LENGTH = 80;

type PlaceInputProps = {
  /** Lieu d'où l'on cherche, écrit tant qu'on ne tape rien ; sans lieu, ce qu'on peut taper. */
  readonly placeName: string;
  readonly value: string;
  readonly onChange: (typed: string) => void;
  /** Dit quand la personne commence à écrire, et quand elle s'arrête. */
  readonly onFocusChange?: (isFocused: boolean) => void;
  /** Avant les mots : une loupe, ou « Retour » sur la carte. */
  readonly before: ReactNode;
  /** Après les mots, tant que rien n'est tapé. */
  readonly after?: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
};

/** Saisie d'une ville, d'un code postal ou d'une église. */
export function PlaceInput(props: PlaceInputProps) {
  const { placeName, value, onChange, onFocusChange, before, after = null, style } = props;
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const change = (isNowFocused: boolean) => {
    setFocused(isNowFocused);
    onFocusChange?.(isNowFocused);
  };
  const frame = { backgroundColor: colors.block, borderColor: colors.block };
  return (
    <View style={[styles.frame, frame, style, isFocused && { borderColor: colors.rubric }]}>
      {before}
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
        onFocus={() => change(true)}
        onBlur={() => change(false)}
        style={[styles.input, { fontSize, color: colors.ink }]}
      />
      {value === '' ? (
        after
      ) : (
        <RoundButton icon="close" label="Effacer" color={colors.inkSoft} onPress={() => onChange('')} />
      )}
    </View>
  );
}

type PlaceFieldProps = Pick<PlaceInputProps, 'placeName' | 'value' | 'onChange'> & {
  /** « Autour de moi » : cherche depuis la position du téléphone. */
  readonly onLocate: () => void;
};

/** Champ du lieu, sur une page sans carte. */
export function PlaceField({ onLocate, ...input }: PlaceFieldProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.line}>
      <PlaceInput
        {...input}
        before={<Icon name="search" color={colors.inkSoft} />}
        style={styles.searching}
      />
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
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.round,
    overflow: 'hidden',
  },
  searching: { paddingLeft: SPACE[4] },
  input: {
    flex: 1,
    minHeight: TARGET.normal,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    fontFamily: FONT.text,
  },
});
