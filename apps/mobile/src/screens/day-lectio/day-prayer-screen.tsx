import { useRouter } from 'expo-router';
import { useId } from 'react';
import { changeDayLectio, readDayLectio, type DayLectio } from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { useLightCandle } from '../../personal/use-personal';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { ActStage } from './act-stage';
import { ContemplateStage } from './contemplate-stage';
import { DAY_GOSPEL, writeNoMeditation } from './day-lectio-words';
import { MeditateStage } from './meditate-stage';
import { PrayStage } from './pray-stage';
import { ReadStage } from './read-stage';
import type { StageProps } from './stage-page';
import { useLectioOfDay } from './use-day-lectio';

/** Les cinq temps, dans l'ordre de `DayLectio.stage`. */
const STAGES = [ReadStage, MeditateStage, PrayStage, ContemplateStage, ActStage] as const;

/** La prière d'un jour, du début à la fin. L'app fermée, elle se rouvre au même temps. */
export function DayPrayerScreen({ askedDate }: { readonly askedDate: string | null }) {
  const today = useToday();
  const date = askedDate ?? today;
  const lectio = useLectioOfDay(date);
  const day = readDayLectio(useDiary(), date);
  if (lectio?.meditation == null || lectio.reference === null) {
    return <NotWritten date={date} reference={lectio?.reference ?? null} />;
  }
  const { meditation, reference } = lectio;
  return <Prayer {...{ date, day, meditation, reference }} />;
}

type PrayerProps = Omit<StageProps, 'onStage' | 'onChange'>;

function Prayer(props: PrayerProps) {
  const { date, day } = props;
  useScreenAwake(true, useId());
  useLightCandle();
  const change = (next: Partial<DayLectio>) =>
    void changeDiary((diary) => changeDayLectio(diary, date, next));
  const Stage = STAGES[day.stage] ?? ReadStage;
  // Une page neuve à chaque temps : elle s'ouvre en haut, et le silence s'arrête quand on le quitte.
  return <Stage key={day.stage} {...props} onChange={change} onStage={(stage) => change({ stage })} />;
}

interface NotWrittenProps {
  readonly date: string;
  /** « Saint Matthieu 2, 1-12 » ; nulle aux jours sans évangile à part (Vendredi saint). */
  readonly reference: string | null;
}

/** Un jour sans méditation, ouvert par son adresse : son évangile se lit quand même. */
function NotWritten({ date, reference }: NotWrittenProps) {
  const router = useRouter();
  return (
    <ScrollPage bottom="alone" header={<PageHeader title={DAY_GOSPEL} />}>
      {reference !== null && <PageText>{reference}</PageText>}
      <PageText>{writeNoMeditation(reference)}</PageText>
      <ButtonLine>
        <PillButton
          isMain
          label="Lire l’évangile"
          onPress={() => router.navigate({ pathname: '/evangile', params: { date } })}
          style={WIDE_BUTTON}
        />
      </ButtonLine>
    </ScrollPage>
  );
}
