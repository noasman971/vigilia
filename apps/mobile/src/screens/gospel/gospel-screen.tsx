import { useRouter } from 'expo-router';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMassWords } from '../../companion/use-texts';
import { useContentState } from '../../content/content-context';
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { useLightCandle } from '../../personal/use-personal';
import { LegendText } from '../../prayer-text/legend-text';
import { PrayerBlockView } from '../../prayer-text/prayer-block-view';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { writeSignLegend } from '../../prayer-text/sign-legend';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { useReadingColumn } from '../../reading/use-reading-column';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { Chips, PillButton } from '../../ui/pills';
import { Screen } from '../../ui/screen';
import { CompanionGospel } from './companion-gospel';
import { describeGospel, type GospelContent, type GospelSources } from './gospel-content';

/** L'évangile d'un jour, en latin, comme dans la messe. */
export function GospelScreen({ askedDate }: { readonly askedDate: string | null }) {
  const { state } = useContentState();
  const { settings } = useSettings();
  useLightCandle();
  useScreenAwake(settings.keepAwake, useId());
  return state.status === 'ready' ? <GospelPage askedDate={askedDate} content={state.content} /> : <Screen />;
}

type GospelPageProps = {
  readonly askedDate: string | null;
  readonly content: Omit<GospelSources, 'engine'>;
};

type GospelRequest = Parameters<typeof describeGospel>[1];

function tryDescribe(
  sources: GospelSources,
  request: GospelRequest,
  settings: AppSettings,
): GospelContent | null {
  try {
    return describeGospel(sources, request, settings);
  } catch (error) {
    console.warn('Évangile non préparé.', error);
    return null;
  }
}

function GospelPage({ askedDate, content: { data, texts } }: GospelPageProps) {
  const engine = useEngine();
  const { settings } = useSettings();
  const router = useRouter();
  const words = useMassWords();
  const today = useToday();
  const date = askedDate ?? today;
  const [askedMass, setAskedMass] = useState<number | null>(null);
  const gospel = tryDescribe({ engine, data, texts }, { date, askedMass }, settings);
  const isCompanion = words !== null && gospel !== null && gospel.blocks.length > 0;
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="L’évangile du jour" />}>
      {gospel === null ? (
        <PageText>Nous n’avons pas pu préparer cet évangile.</PageText>
      ) : isCompanion ? (
        <CompanionGospel
          gospel={gospel}
          words={words}
          onMass={() => router.navigate({ pathname: '/messe', params: { date } })}
        />
      ) : (
        <GospelView gospel={gospel} onChooseMass={setAskedMass} />
      )}
      {!isCompanion && <MassButton date={date} gospel={gospel} />}
    </ScrollPage>
  );
}

type GospelViewProps = {
  readonly gospel: GospelContent;
  readonly onChooseMass: (massNumber: number) => void;
};

function GospelView({ gospel, onChooseMass }: GospelViewProps) {
  const { day, gravure, blocks, choices, massNumber } = gospel;
  const { ink } = useSectionGround('red');
  const { paddingLeft, paddingRight, columnWidth, marginIn } = useReadingColumn();
  const legend = writeSignLegend(blocks);
  return (
    <>
      {gravure !== null && <PictureFigure gravure={gravure} ink={ink} />}
      {choices.length > 0 && massNumber !== null && (
        <Chips label="Messe du jour" choices={choices} value={massNumber} onChange={onChooseMass} />
      )}
      <View style={styles.day}>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {formatLongDate(day.date)}
        </AppText>
        <AppText type="block" heading language="la">
          {day.title}
        </AppText>
      </View>
      {blocks.length === 0 ? (
        <PageText>
          {gospel.celebration === 'Messe'
            ? 'L’évangile de ce jour se lit dans la messe.'
            : `L’évangile de ce jour se lit dans ${gospel.celebration === 'Vigile pascale' ? 'la vigile pascale' : 'l’action liturgique'}.`}
        </PageText>
      ) : (
        <View style={{ paddingLeft, paddingRight }}>
          <PrayerMetricsProvider columnWidth={columnWidth} marginIn={marginIn}>
            {legend !== null && <LegendText text={legend} style={styles.legend} />}
            {blocks.map((block) => (
              <PrayerBlockView key={block.id} block={block} />
            ))}
          </PrayerMetricsProvider>
        </View>
      )}
    </>
  );
}

const MASS_LABELS: Readonly<Record<GospelContent['celebration'], string>> = {
  Messe: 'Suivre la messe',
  'Action liturgique': 'Suivre l’action liturgique',
  'Vigile pascale': 'Suivre la vigile pascale',
};

function MassButton({ date, gospel }: { readonly date: string; readonly gospel: GospelContent | null }) {
  const router = useRouter();
  const messe = gospel === null || gospel.choices.length === 0 ? null : gospel.massNumber;
  const params = messe === null ? { date } : { date, messe: String(messe) };
  return (
    <PillButton
      label={MASS_LABELS[gospel?.celebration ?? 'Messe']}
      isMain
      onPress={() => router.navigate({ pathname: '/messe', params })}
      style={styles.mass}
    />
  );
}

const styles = StyleSheet.create({
  day: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
  legend: { marginBottom: SPACE[3] },
  mass: { alignSelf: 'flex-start', marginHorizontal: SPACE[5], marginTop: SPACE[6] },
});
