import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { StillThread } from '../../light/still-thread';
import { formatCelebrationLink, nameCelebrationOf } from '../../liturgy/celebration-name';
import { useTodayView } from '../../liturgy/use-today-view';
import { useBottomSpace } from '../../navigation/use-bottom-space';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Button } from '../../ui/button';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';

/** Écran Office : les heures ne sont pas encore là ; la messe du jour, si. */
export function OfficeScreen() {
  const { date, day } = useTodayView();
  const { tabSpace } = useBottomSpace();
  const sides = useThreadMargins();
  const router = useRouter();
  // Le jour est écrit dans le lien : l'onglet Messe peut être resté sur un autre.
  const openMass = () => router.navigate({ pathname: '/messe', params: { date } });
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={{ paddingBottom: tabSpace + SPACE[6] }}>
          <ScreenTitle>Office</ScreenTitle>
          <View style={[sides, styles.content]}>
            <AppText type="ui">L’office arrive dans une prochaine version.</AppText>
            <Button label={formatCelebrationLink(nameCelebrationOf(day))} onPress={openMass} />
          </View>
        </ScrollView>
      </BelowStatusBar>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { alignItems: 'flex-start', gap: SPACE[4] } });
