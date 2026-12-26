import { useRouter } from 'expo-router';
import { findNovenaDay } from '../../devotions/novena';
import { useToday } from '../../liturgy/use-today';
import { useSectionGround } from '../../theme/use-ground';
import { CoverHeader, ScrollPage, SectionTitle } from '../../ui/page';
import { PictureCard, PicturePair } from '../../ui/picture-cards';
import { Row, RowGroup } from '../../ui/rows';
import { describeNovenaProgress, NOVENA_TEXTS } from './novena-words';
import { DEVOTION_LINKS, listPrayerSections, type PrayerSection } from './prayer-list';
import { PRAYER_MOMENTS, type PrayerMoment } from './prayer-moments';
import { useFeastTitles, useNovenas } from './use-novenas';

/** Écran Prières : le matin et le soir, les dévotions qui ont leur écran, puis chaque prière, par groupe. */
export function PrayersScreen() {
  return (
    <ScrollPage bottom="tabs" isFullBleed>
      <CoverHeader title="Prières" gravure="jour" ground={useSectionGround('green')} />
      <PicturePair>
        <MomentCard moment={PRAYER_MOMENTS.matin} />
        <MomentCard moment={PRAYER_MOMENTS.soir} />
      </PicturePair>
      <SectionTitle>Dévotions</SectionTitle>
      <Devotions />
      {listPrayerSections().map((section) => (
        <PrayerRows key={section.group} section={section} />
      ))}
    </ScrollPage>
  );
}

/** Ouvre la page d'une prière, ou d'un moment du jour. */
function useOpenPrayer() {
  const router = useRouter();
  return (id: string) => router.navigate({ pathname: '/priere/[id]', params: { id } });
}

function MomentCard({ moment }: { readonly moment: PrayerMoment }) {
  const open = useOpenPrayer();
  const { id, title, detail, gravure, section } = moment;
  return (
    <PictureCard
      gravure={gravure}
      ground={useSectionGround(section)}
      title={title}
      text={detail}
      onPress={() => open(id)}
    />
  );
}

/** Neuvaines en cours, puis ce qui a son écran. Une neuvaine vient d'abord : elle se dit chaque jour. */
function Devotions() {
  const router = useRouter();
  const today = useToday();
  const { novenas } = useNovenas();
  const readTitle = useFeastTitles();
  return (
    <RowGroup>
      {novenas.map(({ id, feast, firstDay }) => {
        const title = readTitle(feast);
        const progress = describeNovenaProgress(findNovenaDay({ firstDay }, today), firstDay, today);
        return (
          <Row
            key={id}
            title={title ?? NOVENA_TEXTS.title}
            titleLanguage={title === null ? 'fr' : 'la'}
            text={title === null ? progress : `${NOVENA_TEXTS.title} · ${progress}`}
            onPress={() => router.navigate({ pathname: '/neuvaine/[id]', params: { id } })}
          />
        );
      })}
      {DEVOTION_LINKS.map(({ title, address }) => (
        <Row key={address} title={title} onPress={() => router.navigate(address)} />
      ))}
    </RowGroup>
  );
}

/** Un groupe : son nom, puis une ligne par prière. */
function PrayerRows({ section }: { readonly section: PrayerSection }) {
  const open = useOpenPrayer();
  return (
    <>
      <SectionTitle>{section.title}</SectionTitle>
      <RowGroup>
        {section.prayers.map(({ id, title }) => (
          <Row key={id} title={title} onPress={() => open(id)} />
        ))}
      </RowGroup>
    </>
  );
}
