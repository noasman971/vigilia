import { BackRim } from '../navigation/back-rim';
import { AppText } from '../ui/app-text';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../ui/screen';

/** Le lien existe déjà dans l'app ; la page dit que la prière n'est pas encore là (phase 6). */
export default function RosaryRoute() {
  const sides = useThreadMargins();
  return (
    <Screen>
      <BelowStatusBar>
        <ScreenTitle>Chapelet</ScreenTitle>
        <AppText type="ui" style={sides}>
          Le chapelet arrive dans une prochaine version.
        </AppText>
      </BelowStatusBar>
      <BackRim />
    </Screen>
  );
}
