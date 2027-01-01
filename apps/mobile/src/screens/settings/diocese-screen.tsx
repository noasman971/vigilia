import type { StoredDiocese } from '@vigilia/content-schema';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import {
  readDioceseLimits,
  readDioceses,
  searchDioceses,
  shortenDioceseName,
} from '../../dioceses/diocese-library';
import { locateDiocese } from '../../dioceses/locate-diocese';
import { useLibrary } from '../../library/library-context';
import { useToday } from '../../liturgy/use-today';
import { useSettingControls } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { say } from '../../ui/brief-notice';
import { Icon } from '../../ui/icon';
import { KeyboardRoom } from '../../ui/keyboard-room';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, useGoBack } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { InputField } from '../me/input-field';
import { describeBishop, DIOCESE_NOT_FOUND } from './diocese-words';

const SEARCH_MS = 20_000;
const ANSWER_MS = 4000;
const MAX_LENGTH = 60;
const NO_ANSWER = 'Aucun diocèse de ce nom.';

/** « Diocèse » : trouvé par la position du téléphone, ou choisi dans la liste. Le canon nomme alors son évêque. */
export function DioceseScreen() {
  const dioceses = readDioceses(useLibrary());
  return (
    <KeyboardRoom>
      <ScrollPage bottom="alone" header={<PageHeader title="Diocèse" />}>
        {dioceses.length === 0 ? (
          <PageText>Cette version de l’app n’a pas la liste des diocèses.</PageText>
        ) : (
          <DioceseChoice dioceses={dioceses} />
        )}
      </ScrollPage>
    </KeyboardRoom>
  );
}

function DioceseChoice({ dioceses }: { readonly dioceses: readonly StoredDiocese[] }) {
  const { settings, updateSettings } = useSettingControls();
  const { colors } = useAppTheme();
  const today = useToday();
  const goBack = useGoBack();
  const { locate, giveUp } = useDioceseSearch(dioceses);
  const [typed, setTyped] = useState('');
  const answers = useMemo(() => searchDioceses(dioceses, typed, today), [dioceses, typed, today]);
  const check = <Icon name="check" size={20} color={colors.rubric} />;
  const choose = ({ id }: StoredDiocese) => {
    giveUp();
    updateSettings({ dioceseId: id, followsPosition: false });
    goBack();
  };
  return (
    <>
      <RowGroup>
        <PositionRow isChosen={settings.followsPosition} onPress={() => void locate()} />
      </RowGroup>
      <View style={styles.search}>
        <InputField
          label="Ou choisissez-le"
          spokenLabel="Chercher un diocèse ou un évêque"
          example="Lyon"
          value={typed}
          maxLength={MAX_LENGTH}
          onChange={setTyped}
          isName
        />
      </View>
      <SpokenStatus sentence={answers.length === 0 ? NO_ANSWER : null}>
        {answers.length === 0 && <PageText>{NO_ANSWER}</PageText>}
      </SpokenStatus>
      {answers.length > 0 && (
        <RowGroup>
          {answers.map((diocese) => (
            <Row
              key={diocese.id}
              title={shortenDioceseName(diocese.name)}
              text={describeBishop(diocese, today)}
              accessibilityLabel={`${diocese.name}. ${describeBishop(diocese, today)}${diocese.id === settings.dioceseId ? '. Choisi' : ''}`}
              after={diocese.id === settings.dioceseId ? check : null}
              onPress={() => choose(diocese)}
            />
          ))}
        </RowGroup>
      )}
    </>
  );
}

const NOT_AVAILABLE = { status: 'unavailable' } as const;

/** Cherche le diocèse où l'on est. Le téléphone met parfois neuf secondes : un choix fait entre-temps dans la liste l'emporte. */
function useDioceseSearch(dioceses: readonly StoredDiocese[]) {
  const { settings, updateSettings } = useSettingControls();
  const library = useLibrary();
  const isSearching = useRef(false);
  const locate = async () => {
    isSearching.current = true;
    say('Recherche de votre position…', SEARCH_MS);
    const limits = readDioceseLimits(library);
    const answer = limits === null ? NOT_AVAILABLE : await locateDiocese(limits);
    if (!isSearching.current) return;
    isSearching.current = false;
    if (answer.status === 'found') {
      updateSettings({ dioceseId: answer.dioceseId, followsPosition: true });
      say(dioceses.find(({ id }) => id === answer.dioceseId)?.name ?? '');
      return;
    }
    // Trouvé par la position, le diocèse d'avant n'est plus celui du lieu. Choisi dans la liste, il reste.
    if (answer.status === 'outside' && settings.followsPosition) updateSettings({ dioceseId: null });
    say(DIOCESE_NOT_FOUND[answer.status], ANSWER_MS);
  };
  const giveUp = () => {
    if (isSearching.current) say('');
    isSearching.current = false;
  };
  return { locate, giveUp };
}

type PositionRowProps = { readonly isChosen: boolean; readonly onPress: () => void };

/** « Selon ma position » : cherche tout de suite, puis à chaque messe. */
function PositionRow({ isChosen, onPress }: PositionRowProps) {
  const { colors } = useAppTheme();
  return (
    <Row
      title="Selon ma position"
      text="Elle reste sur ce téléphone"
      accessibilityLabel={`Selon ma position. Elle reste sur ce téléphone${isChosen ? '. Choisi' : ''}`}
      after={<Icon name={isChosen ? 'check' : 'target'} size={20} color={colors.rubric} />}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[5], paddingBottom: SPACE[4] },
});
