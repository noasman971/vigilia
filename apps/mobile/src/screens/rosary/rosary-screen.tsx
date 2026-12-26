import { useGoBack } from '../../navigation/use-go-back';
import { useLightCandle } from '../../personal/use-personal';
import { RosaryPage } from './rosary-page';
import type { RosaryRequest } from './rosary-request';
import { useRosary } from './use-rosary';

/** Écran du chapelet : celui du jour, celui que l'adresse demande, ou celui qu'on a quitté il y a peu. */
export function RosaryScreen({ request }: { readonly request: RosaryRequest }) {
  const rosary = useRosary(request);
  const goBack = useGoBack();
  useLightCandle();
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
