import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { ControlName } from '../../sheets/setting-controls';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';

export type InputFieldProps = {
  readonly ref?: Ref<TextInputInstance>;
  readonly label: string;
  /** Nom dit par le lecteur d'écran, s'il faut plus que `label`. */
  readonly spokenLabel?: string;
  readonly value: string;
  readonly onChange: (typed: string) => void;
  readonly maxLength: number;
  /** Mot d'exemple, dans le champ vide. */
  readonly example?: string | null;
  /** Latin : ni correction, ni remplissage automatique. */
  readonly language?: 'fr' | 'la';
  readonly isName?: boolean;
  /** Mots que personne d'autre ne doit lire : ni correction, ni vérification, ni suggestion du clavier. */
  readonly isSecret?: boolean;
  readonly isMultiline?: boolean;
  /** Vrai : posé sur une carte, le champ prend le fond de la page. */
  readonly isOnBlock?: boolean;
};

/** Champ de texte et son nom au-dessus. */
export function InputField(props: InputFieldProps) {
  const { ref, label, spokenLabel, value, onChange, maxLength, example = null, language = 'fr' } = props;
  const { isName = false, isSecret = false, isMultiline = false, isOnBlock = false } = props;
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const isPlain = isName || isSecret || language === 'la';
  return (
    <View style={styles.field}>
      <ControlName type="small" tone="inkSoft">
        {label}
      </ControlName>
      <TextInput
        ref={ref}
        accessibilityLabel={spokenLabel ?? label}
        accessibilityHint={example === null ? undefined : `Par exemple : ${example}`}
        accessibilityLanguage={language}
        value={value}
        onChangeText={onChange}
        placeholder={example === null ? undefined : `ex. ${example}`}
        placeholderTextColor={colors.inkSoft}
        allowFontScaling={false}
        autoCapitalize={isName ? 'words' : 'sentences'}
        autoComplete="off"
        // Éteinte, elle ôte aussi les suggestions du clavier (Android : `TYPE_TEXT_FLAG_NO_SUGGESTIONS`).
        autoCorrect={!isPlain}
        disableFullscreenUI
        importantForAutofill="no"
        keyboardAppearance={name === 'light' ? 'light' : 'dark'}
        maxLength={maxLength}
        multiline={isMultiline}
        returnKeyType={isMultiline ? undefined : 'done'}
        selectionColor={colors.focus}
        spellCheck={!isPlain}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          isMultiline && styles.multiline,
          { fontSize, color: colors.ink, backgroundColor: isOnBlock ? colors.background : colors.block },
          { borderColor: isFocused ? colors.focus : colors.contour },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: SPACE[2] },
  input: {
    minHeight: 50,
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[2],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.medium,
    fontFamily: FONT.text,
  },
  multiline: { minHeight: 120, paddingVertical: SPACE[3], textAlignVertical: 'top' },
});
