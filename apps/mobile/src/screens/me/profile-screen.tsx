import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MAX_FIRST_NAME } from '../../personal/personal';
import { changePersonal, usePersonal } from '../../personal/use-personal';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PageHeader, ScrollPage } from '../../ui/page';
import { Touchable } from '../../ui/touchable';
import { InputField } from './input-field';
import { PortraitView } from './portrait-view';
import { PORTRAITS } from './portraits';

/** « Mon profil » : un prénom et une image, gardés sur le téléphone. */
export function ProfileScreen() {
  const { name } = useAppTheme();
  const { firstName, portrait } = usePersonal();
  // Ce qui est tapé garde ses espaces ; ce qui est gardé, non.
  const [typed, setTyped] = useState(firstName);
  const changeName = (next: string) => {
    setTyped(next);
    changePersonal((personal) => ({ ...personal, firstName: next.trim().slice(0, MAX_FIRST_NAME) }));
  };
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title="Mon profil" />}>
        <View style={styles.portrait}>
          <PortraitView gravure={portrait} size={120} />
        </View>
        <View style={styles.name}>
          <InputField
            label="Mon prénom"
            value={typed}
            onChange={changeName}
            maxLength={MAX_FIRST_NAME}
            isName
          />
        </View>
        {/* « Église » n'affiche aucune gravure : il n'y a rien à y choisir. */}
        {name !== 'church' && <PortraitChoice />}
      </ScrollPage>
    </KeyboardRoom>
  );
}

const CELL_SIZE = 66;

/** Grille d'images, quatre par ligne. */
function PortraitChoice() {
  const { colors } = useAppTheme();
  const { portrait } = usePersonal();
  return (
    <>
      <AppText type="small" tone="inkSoft" heading style={styles.label}>
        Mon image
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.grid}>
        {PORTRAITS.map(({ gravure, label }) => {
          const isChosen = gravure === portrait;
          return (
            <Touchable
              key={gravure}
              accessibilityRole="radio"
              accessibilityLabel={`Mon image : ${label}`}
              accessibilityState={{ checked: isChosen }}
              onPress={() => changePersonal((personal) => ({ ...personal, portrait: gravure }))}
              style={[styles.choice, { borderColor: isChosen ? colors.rubric : 'transparent' }]}
            >
              <PortraitView gravure={gravure} size={CELL_SIZE} />
            </Touchable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  portrait: { alignItems: 'center', paddingTop: SPACE[2], paddingBottom: SPACE[4] },
  name: { paddingHorizontal: SPACE[5] },
  label: { paddingHorizontal: SPACE[5], paddingTop: SPACE[5], paddingBottom: SPACE[2] },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[3],
  },
  choice: {
    alignItems: 'center',
    padding: STROKE.strong,
    borderWidth: STROKE.strong,
    borderRadius: RADIUS.round,
  },
});
