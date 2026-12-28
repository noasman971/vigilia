import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { writeDistance } from '../../churches/church-geometry';
import { addDays, isFeastDay, writeSlot, writeVerified } from '../../churches/church-times';
import { findNextConfession } from '../../churches/next-confession';
import { useDiary } from '../../companion/use-diary';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { WIDE_BUTTON } from '../../ui/button-line';
import { PillButton } from '../../ui/pills';
import { writeAddress } from './church-screen';
import { useChurchDirectory, useChurchPlace, useMinute } from './use-churches';

/** « Prochaine confession » près du lieu choisi. Rien si la bibliothèque n'a pas les églises. */
export function NextConfessionCard() {
  const router = useRouter();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  const now = useMinute();
  const { onlyTraditional } = useDiary();
  const next = useMemo(
    () => (directory === null ? null : findNextConfession(directory, place, onlyTraditional, now)),
    [directory, place, onlyTraditional, now],
  );
  if (directory === null) return null;
  return (
    <View style={styles.card}>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {`Prochaine confession, près de ${place.name}`}
      </AppText>
      {next === null ? (
        <AppText type="ui" family={FONT.text}>
          Aucun horaire relevé à moins de 60 km.
        </AppText>
      ) : (
        <>
          <AppText type="block" heading>
            {next.church.name}
          </AppText>
          <AppText type="ui" family={FONT.textSemiBold} tone="rubric">
            {writeSlot(next.slot, next.now)}
          </AppText>
          <AppText type="ui" family={FONT.text}>
            {`${writeAddress(next.church, directory)}, à ${writeDistance(next.distance)}`}
          </AppText>
          {next.slot[3] !== undefined && next.slot[3] !== '' && (
            <AppText type="ui" family={FONT.text}>
              {next.slot[3]}
            </AppText>
          )}
          {next.church.rules !== undefined && (
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {`Horaire vérifié le ${writeVerified(next.church)}`}
            </AppText>
          )}
          {isFeastDay(addDays(next.now.date, next.slot[0])) && (
            <AppText type="ui" family={FONT.text} tone="rubric">
              Jour de fête : l’horaire peut changer.
            </AppText>
          )}
        </>
      )}
      <View style={styles.buttons}>
        {next !== null && (
          <PillButton
            label="Voir"
            onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: next.church.id } })}
            style={WIDE_BUTTON}
          />
        )}
        <PillButton
          isMain
          label="Où se confesser"
          onPress={() => router.navigate('/eglises')}
          style={WIDE_BUTTON}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 2, paddingHorizontal: SPACE[5], paddingTop: SPACE[5] },
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[3] },
});
