import { useRouter } from 'expo-router';
import { findPrayer } from '../../devotions/prayer-catalogue';
import { Chips } from '../../ui/pills';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';
import { findPrayerPicture } from './prayer-gravures';
import { findPrayerMoment, type MomentId, type PrayerMoment } from './prayer-moments';
import { ReturnToPrayers } from './return-to-prayers';

/** Page d'une prière du catalogue, ou d'un moment du jour. Une clé inconnue (lien ancien) ramène à la liste. */
export function PrayerPage({ prayerId }: { readonly prayerId: string }) {
  const moment = findPrayerMoment(prayerId);
  const prayer = findPrayer(prayerId);
  if (moment !== null) return <MomentPage moment={moment} />;
  if (prayer === null) return <ReturnToPrayers />;
  return (
    <PrayerFrame
      title={prayer.title}
      picture={findPrayerPicture(prayer)}
      prayers={[prayer]}
      favourite={{ kind: 'prayer', id: prayer.id }}
    >
      <PrayerBody prayers={[prayer]} hasTitles={false} />
    </PrayerFrame>
  );
}

const MOMENT_CHOICES = [
  { value: 'matin', label: 'Matin' },
  { value: 'soir', label: 'Soir' },
] as const;

/** Prière du matin ou du soir ; l'autre est à une touche, à la même adresse. */
function MomentPage({ moment }: { readonly moment: PrayerMoment }) {
  const router = useRouter();
  const choice = (
    <Chips<MomentId>
      label="Prière"
      choices={MOMENT_CHOICES}
      value={moment.id}
      onChange={(id) => router.setParams({ id })}
    />
  );
  return (
    <PrayerFrame title={moment.title} picture={moment} prayers={moment.prayers} choice={choice}>
      <PrayerBody prayers={moment.prayers} hasTitles />
    </PrayerFrame>
  );
}
