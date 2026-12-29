import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState } from '../../content/content-context';
import { readContentFacts } from '../../sheets/text-provenance';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { SectionTitle } from '../../ui/page';
import { Row, RowGroup } from '../../ui/rows';
import { describeVersions, SOURCE_CODE_URL } from './about';
import { Credits } from './credits';

/** « À propos » : sources, licences, version, code source. Le seul endroit de l'app où les crédits s'écrivent. */
export function AboutGroup() {
  const { state } = useContentState();
  const [areCreditsOpen, setCreditsOpen] = useState(false);
  const facts = state.status === 'ready' ? readContentFacts(state.content.rows) : null;
  return (
    <>
      <SectionTitle>À propos</SectionTitle>
      <RowGroup>
        <Row
          title="Sources et licences"
          text={facts === null ? undefined : describeVersions(Constants.expoConfig?.version ?? null, facts)}
          onPress={() => setCreditsOpen(true)}
        />
        <SourceCodeRow />
      </RowGroup>
      <BottomSheet
        visible={areCreditsOpen}
        title="Sources et licences"
        variant="tall"
        onClose={() => setCreditsOpen(false)}
      >
        {facts !== null && <Credits facts={facts} />}
      </BottomSheet>
    </>
  );
}

const FAILED_LINK_TEXT = `Ce lien ne s’est pas ouvert : ${SOURCE_CODE_URL}`;

/** Dépôt public du code, ouvert dans le navigateur. Si rien ne s'ouvre, l'adresse s'écrit. */
function SourceCodeRow() {
  const [hasFailed, setFailed] = useState(false);
  const open = () => {
    setFailed(false);
    Linking.openURL(SOURCE_CODE_URL).catch(() => setFailed(true));
  };
  return (
    <View>
      <Row title="Code source" accessibilityLabel="Code source, dans le navigateur" onPress={open} />
      <SpokenStatus sentence={hasFailed ? FAILED_LINK_TEXT : null}>
        {hasFailed && (
          <AppText type="small" style={{ paddingBottom: SPACE[4] }}>
            {FAILED_LINK_TEXT}
          </AppText>
        )}
      </SpokenStatus>
    </View>
  );
}
