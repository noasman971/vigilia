import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { nameCelebration } from '../../liturgy/celebration-name';
import { describeColorLines } from '../../liturgy/color-lines';
import type { DayView } from '../../liturgy/day-view';
import { findShownMass } from '../../liturgy/shown-mass';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ColorLineRow, MemoryLines } from '../../ui/day-lines';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { describeMassCount } from './today-content';

type TomorrowSheetProps = {
  readonly day: DayView;
  readonly visible: boolean;
  readonly onClose: () => void;
};

/** Le lendemain en une feuille : de quoi préparer sa messe la veille, sans quitter Aujourd'hui. */
export function TomorrowSheet({ day, visible, onClose }: TomorrowSheetProps) {
  const router = useRouter();
  const [mainLine, ...otherLines] = describeColorLines(day);
  const massCount = describeMassCount(day);
  const celebration = nameCelebration(findShownMass(day), day.dayOfWeek);
  const openMass = () => {
    onClose();
    router.navigate({ pathname: '/messe', params: { date: day.date } });
  };
  return (
    <BottomSheet visible={visible} title={day.title} titleLanguage="la" variant="tall" onClose={onClose}>
      <View style={styles.lines}>
        <AppText type="ui" numerals="oldstyle">
          {formatLongDate(day.date)}
        </AppText>
        {mainLine !== undefined && <ColorLineRow line={mainLine} classNumber={day.classNumber} />}
        {otherLines.map((line) => (
          <ColorLineRow key={line.text} line={line} />
        ))}
        <MemoryLines titles={day.commemorationTitles} untitledCount={day.untitledCommemorationCount} />
        {massCount !== null && <AppText type="ui">{`${capitalize(massCount)} ce jour-là.`}</AppText>}
      </View>
      <Button
        label={celebration === 'Messe' ? 'Messe de ce jour' : celebration}
        onPress={openMass}
        style={styles.button}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  lines: { gap: SPACE[2] },
  button: { marginTop: SPACE[5] },
});
