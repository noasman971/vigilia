import { findPrayer } from '../../devotions/prayer-catalogue';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';
import { ReturnToPrayers } from './return-to-prayers';

/** Page d'une prière du catalogue. Une clé inconnue (lien ancien, autre version) ramène à la liste. */
export function PrayerPage({ prayerId }: { readonly prayerId: string }) {
  const prayer = findPrayer(prayerId);
  if (prayer === null) return <ReturnToPrayers />;
  return (
    <PrayerFrame title={prayer.title} prayers={[prayer]}>
      <PrayerBody prayers={[prayer]} hasTitles={false} />
    </PrayerFrame>
  );
}
