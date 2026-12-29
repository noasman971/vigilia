import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findLastDay, findNovenaDay, type Novena } from '../../devotions/novena';
import { getPrayer } from '../../devotions/prayer-catalogue';
import { findFeastGravure } from '../../gravures/choose-gravure';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { PillButton } from '../../ui/pills';
import { NovenaReminder } from './novena-reminder';
import { NovenaSheet } from './novena-sheet';
import { describeNovenaProgress, NOVENA_TEXTS, writeNovenaDates } from './novena-words';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';
import { ReturnToPrayers } from './return-to-prayers';
import { useFeastTitles, useNovenas } from './use-novenas';

/** Neuvaine en cours. Une clé inconnue (neuvaine finie ou arrêtée) ramène à la liste. */
export function NovenaPage({ novenaId }: { readonly novenaId: string }) {
  const { novenas, save } = useNovenas();
  const novena = novenas.find(({ id }) => id === novenaId);
  if (novena === undefined) return <ReturnToPrayers />;
  const change = (next: Novena) => save(novenas.map((other) => (other.id === next.id ? next : other)));
  const stop = () => save(novenas.filter(({ id }) => id !== novenaId));
  return <NovenaDay novena={novena} onChange={change} onStop={stop} />;
}

type NovenaDayProps = {
  readonly novena: Novena;
  readonly onChange: (novena: Novena) => boolean;
  readonly onStop: () => boolean;
};

/** Le jour, déduit de la date, puis les prières choisies. Rien ne demande si l'on a prié. */
function NovenaDay({ novena, onChange, onStop }: NovenaDayProps) {
  const today = useToday();
  const [isSheetOpen, setSheetOpen] = useState(false);
  const { feast, firstDay } = novena;
  const title = useFeastTitles()(feast);
  const prayers = novena.prayers.map(getPrayer);
  const progress = findNovenaDay(novena, today);
  const gravure = (title === null ? null : findFeastGravure(title)) ?? 'cierge';
  return (
    <PrayerFrame title={NOVENA_TEXTS.title} picture={{ gravure, section: 'gold' }} prayers={prayers}>
      <View style={styles.head}>
        {title !== null && (
          <AppText type="block" language="la">
            {title}
          </AppText>
        )}
        <AppText type="lead" heading>
          {describeNovenaProgress(progress, firstDay, today)}
        </AppText>
        <AppText type="ui" tone="inkSoft">
          {writeNovenaDates(firstDay, findLastDay(firstDay), today)}
        </AppText>
        <PillButton label={NOVENA_TEXTS.change} onPress={() => setSheetOpen(true)} style={styles.change} />
      </View>
      {progress.kind !== 'finished' && <NovenaReminder novena={novena} today={today} onChange={onChange} />}
      {prayers.length === 0 ? (
        <AppText type="ui">{NOVENA_TEXTS.noPrayer}</AppText>
      ) : (
        <PrayerBody prayers={prayers} hasTitles />
      )}
      <NovenaSheet
        visible={isSheetOpen}
        novena={novena}
        today={today}
        onChange={onChange}
        onStop={onStop}
        onClose={() => setSheetOpen(false)}
      />
    </PrayerFrame>
  );
}

const styles = StyleSheet.create({
  head: { gap: SPACE[1], marginBottom: SPACE[4] },
  change: { alignSelf: 'flex-start', marginTop: SPACE[2] },
});
