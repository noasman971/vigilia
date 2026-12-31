import { useId, useState, type ComponentProps } from 'react';
import { useContentState } from '../../content/content-context';
import { ListenButton } from '../../listening/listen-button';
import { ListenedPage } from '../../listening/listened-page';
import { useListening } from '../../listening/use-listening';
import { useEngine } from '../../liturgy/engine-context';
import { useLightCandle } from '../../personal/use-personal';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { Screen } from '../../ui/screen';
import { useWatchedDays } from '../mass/use-followed-mass';
import { CompanionGospel } from './companion-gospel';
import { describeGospel, type GospelContent, type GospelSources } from './gospel-content';
import { listGospelUnits } from './gospel-listening';
import { useGospelFrench } from './use-gospel-french';

const TITLE = 'L’évangile du jour';

/** L'évangile d'un jour. */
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
  const { today } = useWatchedDays();
  const date = askedDate ?? today;
  const [askedMass, setAskedMass] = useState<number | null>(null);
  const gospel = tryDescribe({ engine, data, texts }, { date, askedMass }, settings);
  if (gospel === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title={TITLE} />}>
        <PageText>Nous n’avons pas pu préparer cet évangile.</PageText>
      </ScrollPage>
    );
  }
  return <ReadyGospel gospel={gospel} date={date} onChooseMass={setAskedMass} />;
}

type ReadyGospelProps = Omit<ComponentProps<typeof CompanionGospel>, 'translation'>;

/** L'évangile préparé : il se lit, et son français s'écoute. */
function ReadyGospel(props: ReadyGospelProps) {
  const { gospel, date } = props;
  const { language } = useSettings().settings;
  const translation = useGospelFrench(gospel);
  const units = listGospelUnits(translation.french, language);
  // Sans français à l'écran, il n'y a rien à lire : la voix qui lisait se tait.
  const id = `evangile/${date}/${gospel.massNumber}`;
  const listening = useListening(units.length === 0 ? null : { id, language: 'fr', units });
  const header = (
    <PageHeader title={TITLE}>
      <ListenButton listening={listening} />
    </PageHeader>
  );
  return (
    <ListenedPage listening={listening} header={header}>
      <CompanionGospel {...props} translation={translation} />
    </ListenedPage>
  );
}
