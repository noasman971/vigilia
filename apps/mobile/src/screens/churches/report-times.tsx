import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { Church } from '../../churches/church-types';
import { NO_REPORT_ADDRESS, REPORT_ADDRESS, writeReportLink } from '../../report/report-address';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { ButtonLine } from '../../ui/button-line';
import { PageText } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { InputField } from '../me/input-field';
import { PROBLEMS, writeTimesReport, type Problem } from './times-report';

const TITLE = 'Signaler une erreur d’horaire';
const LONGEST = { times: 400, proof: 200 } as const;
const NO_MAIL = 'Aucune app de courriel ne s’est ouverte.';

type ReportTimesProps = {
  readonly church: Church;
  /** Où va le signalement ; vide : pas encore choisie. */
  readonly address?: string;
};

/** Bouton « Signaler une erreur d'horaire » de la fiche d'une église, et sa feuille. */
export function ReportTimes({ church, address = REPORT_ADDRESS }: ReportTimesProps) {
  const [isOpen, setOpen] = useState(false);
  const hasNoAddress = isOpen && address === '';
  return (
    <>
      <ButtonLine>
        <PillButton label={TITLE} onPress={() => setOpen(true)} />
      </ButtonLine>
      <SpokenStatus sentence={hasNoAddress ? NO_REPORT_ADDRESS : null}>
        {hasNoAddress && <PageText isSoft>{NO_REPORT_ADDRESS}</PageText>}
      </SpokenStatus>
      {address !== '' && (
        <BottomSheet visible={isOpen} title={TITLE} variant="full" onClose={() => setOpen(false)}>
          <ReportForm church={church} address={address} onSent={() => setOpen(false)} />
        </BottomSheet>
      )}
    </>
  );
}

type ReportFormProps = {
  readonly church: Church;
  readonly address: string;
  readonly onSent: () => void;
};

/** Ce qui ne va pas, les bonnes heures, et où on les a vues. L'app n'envoie rien : elle prépare un courriel. */
function ReportForm({ church, address, onSent }: ReportFormProps) {
  const [problem, setProblem] = useState<Problem>('wrong');
  const [times, setTimes] = useState('');
  const [proof, setProof] = useState('');
  const [hasFailed, setFailed] = useState(false);
  const needsTimes = problem !== 'none';
  const send = () => {
    const report = writeTimesReport(church, { problem, times: needsTimes ? times : '', proof });
    Linking.openURL(writeReportLink(address, report)).then(onSent, () => setFailed(true));
  };
  return (
    <View style={styles.form}>
      <Chips label="Ce qui ne va pas" choices={PROBLEMS} value={problem} onChange={setProblem} />
      {needsTimes && (
        <InputField
          label="Les bonnes heures"
          value={times}
          onChange={setTimes}
          maxLength={LONGEST.times}
          example="le samedi de 16 h à 17 h"
          isMultiline
        />
      )}
      <InputField
        label="Où les avez-vous vues ? (facultatif)"
        value={proof}
        onChange={setProof}
        maxLength={LONGEST.proof}
        example="à la porte de l’église"
      />
      <AppText type="small" family={FONT.text} tone="inkSoft">
        Votre app de courriel s’ouvre avec le message : relisez-le, puis envoyez-le. Il ne dit que l’église,
        l’horaire affiché et ce que vous écrivez ici. Votre adresse s’y verra, comme dans tout courriel.
      </AppText>
      <SpokenStatus sentence={hasFailed ? NO_MAIL : null}>
        {hasFailed && <AppText type="ui">{NO_MAIL}</AppText>}
      </SpokenStatus>
      <PillButton
        label="Préparer le courriel"
        isMain
        isDisabled={needsTimes && times.trim() === ''}
        onPress={send}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACE[4], paddingBottom: SPACE[5] },
});
