import { useGoBack } from '../../navigation/use-go-back';
import { RosaryPage } from './rosary-page';
import { SeriesChoice } from './series-choice';
import { useRosary } from './use-rosary';

/** Écran du chapelet : la série à choisir, ou le chapelet en cours. */
export function RosaryScreen() {
  const rosary = useRosary();
  const goBack = useGoBack();
  if (rosary.progress === null) return <SeriesChoice onChoose={rosary.begin} />;
  const finish = () => {
    rosary.finish();
    goBack();
  };
  return (
    <RosaryPage
      progress={rosary.progress}
      onMove={rosary.move}
      onChangeSeries={rosary.changeSeries}
      onRestart={rosary.restart}
      onFinish={finish}
    />
  );
}
