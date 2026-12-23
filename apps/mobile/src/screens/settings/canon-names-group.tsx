import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { NameForms } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { ControlName } from '../../sheets/setting-controls';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { cleanName, describeNameState } from './canon-names';
import { CANON_NAME_FIELDS, NAME_FORMS, type CanonNameField } from './setting-groups';
import { SettingsBlock } from './settings-block';

/**
 * Attente après la dernière lettre, en ms, avant d'enregistrer : chaque nom gardé donne un nouveau moteur,
 * et la messe se recompose.
 */
const SAVE_DELAY = 500;
/** Un nom de pape ou d'évêque tient largement dedans. */
const MAX_NAME_LENGTH = 80;

/** Noms du pape et de l'évêque, sous les deux formes que lisent les textes. */
export function CanonNamesGroup() {
  return (
    <SettingsBlock title="Noms au canon">
      <AppText type="small" tone="inkSoft">
        Sans nom saisi, le texte garde « N. ». Écrivez les deux formes latines : l’app n’en déduit aucune.
      </AppText>
      {CANON_NAME_FIELDS.map((field) => (
        <PersonName key={field.key} field={field} />
      ))}
    </SettingsBlock>
  );
}

/** Ce qui est tapé, enregistré après une pause ou en quittant l'écran. */
function useNameDraft(key: CanonNameField['key']) {
  const { settings, updateSettings } = useSettings();
  const [draft, setDraft] = useState<NameForms>(settings[key]);
  const isPending = useRef(false);
  const save = useEffectEvent(() => {
    if (!isPending.current) return;
    isPending.current = false;
    updateSettings({
      [key]: { accusative: cleanName(draft.accusative), ablative: cleanName(draft.ablative) },
    });
  });
  useEffect(() => {
    const timer = setTimeout(() => save(), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(() => () => save(), []);
  const change = (form: keyof NameForms, typed: string) => {
    isPending.current = true;
    setDraft({ ...draft, [form]: typed });
  };
  return { draft, saved: settings[key], change };
}

function PersonName({ field }: { readonly field: CanonNameField }) {
  const { draft, saved, change } = useNameDraft(field.key);
  return (
    <View style={styles.person}>
      <AppText type="ui">{field.label}</AppText>
      {NAME_FORMS.map(({ form, label }) => (
        <NameInput
          key={form}
          label={label}
          spokenLabel={`${field.label}, ${label.toLowerCase()}`}
          value={draft[form]}
          example={field.examples?.[form] ?? null}
          onChange={(typed) => change(form, typed)}
        />
      ))}
      <AppText type="small">{describeNameState(saved)}</AppText>
    </View>
  );
}

type NameInputProps = {
  readonly label: string;
  readonly spokenLabel: string;
  readonly value: string;
  readonly example: string | null;
  readonly onChange: (typed: string) => void;
};

/** Champ d'un nom latin : ni correction, ni remplissage automatique. */
function NameInput({ label, spokenLabel, value, example, onChange }: NameInputProps) {
  const { colors, name, shape } = useAppTheme();
  const [isFocused, setFocused] = useState(false);
  const { fontSize } = resolveTypeSize('ui', shape.fontScale, shape.width);
  return (
    <View style={styles.field}>
      <ControlName type="small" tone="inkSoft">
        {label}
      </ControlName>
      <TextInput
        accessibilityLabel={spokenLabel}
        accessibilityHint={example === null ? undefined : `Par exemple : ${example}`}
        accessibilityLanguage="la"
        value={value}
        onChangeText={onChange}
        placeholder={example === null ? undefined : `ex. ${example}`}
        placeholderTextColor={colors.inkSoft}
        allowFontScaling={false}
        autoCapitalize="words"
        autoComplete="off"
        autoCorrect={false}
        disableFullscreenUI
        importantForAutofill="no"
        keyboardAppearance={name === 'light' ? 'light' : 'dark'}
        maxLength={MAX_NAME_LENGTH}
        returnKeyType="done"
        selectionColor={colors.focus}
        spellCheck={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          { fontSize, color: colors.ink, backgroundColor: colors.blockLit },
          { borderColor: isFocused ? colors.focus : colors.contour },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  person: { gap: SPACE[2] },
  field: { gap: SPACE[1] },
  input: {
    minHeight: TARGET.normal,
    paddingHorizontal: SPACE[3],
    paddingVertical: SPACE[2],
    borderWidth: STROKE.contour,
    borderRadius: RADIUS.medium,
    fontFamily: FONT.textMedium,
  },
});
