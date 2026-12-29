import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  View,
  type HostInstance,
  type LayoutChangeEvent,
} from 'react-native';
import type { ChurchDirectory } from '../../churches/church-directory';
import { writeDistance } from '../../churches/church-geometry';
import { writeSurveyDate } from '../../churches/church-times';
import type { Church } from '../../churches/church-types';
import { describeRite } from '../../churches/communities';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_SHADOW, RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { RoundButton } from '../../ui/pills';
import { ChurchButtons, SeeButton } from './church-buttons';
import { writeIndication } from './church-list';
import { writeAddress } from './church-screen';
import type { Visit } from './map-visits';
import { RouteButton } from './route-button';

/** L'église touchée : sa prochaine heure si elle est connue, et sa distance au lieu choisi. */
export type ChosenChurch = {
  readonly church: Church;
  readonly visit: Visit | null;
  readonly distance: number;
};

type ChurchPeekProps = {
  readonly chosen: ChosenChurch;
  readonly directory: ChurchDirectory;
  /** Place sous le champ et les filtres ; sans elle, la colonne d'un écran large, qui défile déjà. */
  readonly room?: number;
  readonly onClose: () => void;
  readonly onHeight: (height: number) => void;
};

const NO_RITE = 'Rite non indiqué';

/** Petite fiche d'une église touchée sur la carte. Trop haute pour sa place, ses mots défilent ; ses boutons restent. */
export function ChurchPeek({ chosen, directory, room, onClose, onHeight }: ChurchPeekProps) {
  const { church, visit, distance } = chosen;
  const { colors } = useAppTheme();
  const title = useRef<HostInstance>(null);
  useEffect(() => {
    if (title.current !== null) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, [church.id]);
  const survey = visit === null ? '' : writeSurveyDate(visit.church, directory.timesDate);
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) => onHeight(Math.ceil(layout.height));
  return (
    <View
      testID="church-card"
      onLayout={measure}
      onAccessibilityEscape={onClose}
      style={[styles.card, { backgroundColor: colors.background, maxHeight: room }]}
    >
      <View style={styles.head}>
        <AppText ref={title} type="block" heading style={styles.name}>
          {church.name}
        </AppText>
        <RoundButton icon="close" label="Fermer" onPress={onClose} />
      </View>
      <ScrollView testID="church-card-words" style={styles.scroll} contentContainerStyle={styles.words}>
        {visit === null ? (
          <AppText type="ui" family={FONT.text}>
            {writeIndication(church)}
          </AppText>
        ) : (
          <AppText type="ui" family={FONT.textSemiBold} tone="rubric">
            {visit.when}
          </AppText>
        )}
        <AppText type="ui" family={FONT.text}>
          {`${writeAddress(church, directory)}, à ${writeDistance(distance)}`}
        </AppText>
        <AppText type="ui" family={FONT.text}>
          {describeRite(church) || NO_RITE}
        </AppText>
        {survey !== '' && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {survey}
          </AppText>
        )}
      </ScrollView>
      <View style={styles.buttons}>
        <ChurchButtons>
          <SeeButton church={church} />
          <RouteButton church={church} />
        </ChurchButtons>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingBottom: SPACE[5],
    borderTopLeftRadius: RADIUS.large,
    borderTopRightRadius: RADIUS.large,
    boxShadow: MAP_SHADOW.panel,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: SPACE[3],
    paddingLeft: SPACE[5],
    paddingRight: SPACE[2],
  },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingTop: SPACE[2] },
  scroll: { flexGrow: 0, flexShrink: 1 },
  words: { gap: 2, paddingHorizontal: SPACE[5] },
  buttons: { paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
});
