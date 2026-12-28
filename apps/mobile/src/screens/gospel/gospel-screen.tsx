import { useId, useState } from 'react';
import { useContentState } from '../../content/content-context';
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
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="L’évangile du jour" />}>
      {gospel === null ? (
        <PageText>Nous n’avons pas pu préparer cet évangile.</PageText>
      ) : (
        <CompanionGospel gospel={gospel} date={date} onChooseMass={setAskedMass} />
      )}
    </ScrollPage>
  );
}
