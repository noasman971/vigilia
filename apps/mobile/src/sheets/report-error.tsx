import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../accessibility/spoken-status';
import { NO_REPORT_ADDRESS, REPORT_ADDRESS, writeReportLink } from '../report/report-address';
import { SPACE } from '../theme/tokens';
import { AppText } from '../ui/app-text';
import { Button } from '../ui/button';

const REPORT = { subject: 'Une erreur dans Vigilia', body: '' };

/** Bouton « Signaler une erreur » d'une feuille : tant qu'aucune adresse n'est choisie, le bouton le dit et n'ouvre rien. */
export function ReportError() {
  const [isAsked, setAsked] = useState(false);
  const report = () => {
    if (REPORT_ADDRESS === '') setAsked(true);
    else void Linking.openURL(writeReportLink(REPORT_ADDRESS, REPORT));
  };
  return (
    <View style={styles.report}>
      <Button label="Signaler une erreur" onPress={report} style={styles.button} />
      <SpokenStatus sentence={isAsked ? NO_REPORT_ADDRESS : null}>
        {isAsked && <AppText type="ui">{NO_REPORT_ADDRESS}</AppText>}
      </SpokenStatus>
    </View>
  );
}

const styles = StyleSheet.create({
  report: { gap: SPACE[2], marginTop: SPACE[1] },
  button: { alignSelf: 'flex-start' },
});
