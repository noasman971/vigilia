import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCanonPeople } from '../../dioceses/use-canon-people';
import { cleanName, MAX_NAME_LENGTH, orReigningPope, type NameForms } from '../../preferences/settings';
import { useSettingControls } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { Row } from '../../ui/rows';
import { InputField } from '../me/input-field';
import { describeCanonNames, describeDioceseBishop, describeNameState } from './canon-names';
import { CANON_NAME_FIELDS, NAME_FORMS, type CanonNameField } from './setting-groups';

/**
 * Attente après la dernière lettre, en ms, avant d'enregistrer : chaque nom gardé donne un nouveau moteur,
 * et la messe se recompose.
 */
const SAVE_DELAY = 500;

/** « Noms au canon » : une ligne qui dit les noms gardés, et déplie leurs champs. */
export function CanonNamesRow() {
  const { colors } = useAppTheme();
  const [isOpen, setOpen] = useState(false);
  const summary = describeCanonNames(useCanonPeople());
  return (
    <View>
      <Row
        title="Noms au canon"
        text={summary}
        accessibilityLabel={`Noms au canon. ${summary}. ${isOpen ? 'Replier' : 'Changer'}`}
        after={<Icon name={isOpen ? 'up' : 'down'} size={20} color={colors.inkSoft} />}
        onPress={() => setOpen(!isOpen)}
      />
      {isOpen && (
        <View style={styles.people}>
          {CANON_NAME_FIELDS.map((field) => (
            <PersonName key={field.key} field={field} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Ce qui est tapé, enregistré après une pause ou en quittant l'écran. */
function useNameDraft(key: CanonNameField['key']) {
  const { settings, updateSettings } = useSettingControls();
  const [draft, setDraft] = useState<NameForms>(settings[key]);
  const isPending = useRef(false);
  const save = useEffectEvent(() => {
    if (!isPending.current) return;
    isPending.current = false;
    const typed = { accusative: cleanName(draft.accusative), ablative: cleanName(draft.ablative) };
    updateSettings({ [key]: key === 'popeName' ? orReigningPope(typed) : typed });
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

/** Un nom, sous les deux formes que lisent les textes. L'app n'en déduit aucune. */
function PersonName({ field }: { readonly field: CanonNameField }) {
  const { draft, saved, change } = useNameDraft(field.key);
  const people = useCanonPeople();
  const byDiocese = field.key === 'bishopName' ? describeDioceseBishop(people) : null;
  return (
    <View style={styles.person}>
      <AppText type="label">{field.label}</AppText>
      {NAME_FORMS.map(({ form, label }) => (
        <InputField
          key={form}
          label={label}
          spokenLabel={`${field.label}, ${label.toLowerCase()}`}
          value={draft[form]}
          example={field.examples?.[form] ?? null}
          maxLength={MAX_NAME_LENGTH}
          onChange={(typed) => change(form, typed)}
          language="la"
          isName
          isOnBlock
        />
      ))}
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {byDiocese ?? describeNameState(field.key, saved)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  people: { gap: SPACE[6], paddingTop: SPACE[2], paddingBottom: SPACE[5] },
  person: { gap: SPACE[3] },
});
