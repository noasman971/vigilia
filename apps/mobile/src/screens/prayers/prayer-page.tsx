import { REGINA_CAELI_ID } from '../../devotions/angelus';
import { findPrayer } from '../../devotions/prayer-catalogue';
import { MomentScreen } from '../moment/moment-screen';
import { AngelusPage } from './angelus-page';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';
import { findPrayerPicture } from './prayer-gravures';
import { findPrayerMoment } from './prayer-moments';
import { ReturnToPrayers } from './return-to-prayers';

/**
 * Page d'une prière du catalogue, ou d'un moment du jour. Le *Regina cæli* a la sienne avec l'Angélus. Une clé inconnue
 * (lien ancien) ramène à la liste.
 */
export function PrayerPage({ prayerId }: { readonly prayerId: string }) {
  const moment = findPrayerMoment(prayerId);
  const prayer = findPrayer(prayerId);
  if (moment !== null) return <MomentScreen moment={moment.id} />;
  if (prayer === null) return <ReturnToPrayers />;
  if (prayer.id === REGINA_CAELI_ID) return <AngelusPage first={prayer.id} />;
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
