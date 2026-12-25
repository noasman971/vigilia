import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { useContentState } from '../../content/content-context';
import { NO_REPORT_ADDRESS } from '../../sheets/report-error';
import { readContentFacts } from '../../sheets/text-provenance';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { describeVersions, SOURCE_CODE_URL } from './about';
import { Credits } from './credits';
import { SettingsBlock } from './settings-block';

/** « À propos » : sources, licences, code source, erreurs, version. */
export function AboutGroup() {
  const { state } = useContentState();
  const [openSheet, setOpenSheet] = useState<'credits' | 'report' | null>(null);
  const close = () => setOpenSheet(null);
  const facts = state.status === 'ready' ? readContentFacts(state.content.rows) : null;
  return (
    <>
      <SettingsBlock title="À propos">
        <OpenRow label="Sources et licences" onPress={() => setOpenSheet('credits')} />
        <OpenRow label="Signaler une erreur" onPress={() => setOpenSheet('report')} />
        <SourceCodeRow />
        {facts !== null && (
          <AppText type="small" tone="inkSoft" numerals="oldstyle">
            {describeVersions(Constants.expoConfig?.version ?? null, facts)}
          </AppText>
        )}
      </SettingsBlock>
      <BottomSheet
        visible={openSheet === 'credits'}
        title="Sources et licences"
        variant="tall"
        onClose={close}
      >
        {facts !== null && <Credits facts={facts} />}
      </BottomSheet>
      <BottomSheet
        visible={openSheet === 'report'}
        title="Signaler une erreur"
        variant="tall"
        onClose={close}
      >
        <AppText type="ui">{NO_REPORT_ADDRESS}</AppText>
      </BottomSheet>
    </>
  );
}

type OpenRowProps = {
  readonly label: string;
  readonly role?: 'button' | 'link';
  readonly hint?: string;
  readonly onPress: () => void;
};

/** Ligne qui ouvre quelque chose : une feuille, ou un lien. */
function OpenRow({ label, role = 'button', hint, onPress }: OpenRowProps) {
  return (
    <Touchable accessibilityRole={role} accessibilityHint={hint} onPress={onPress} style={styles.row}>
      <AppText type="ui" style={styles.label}>
        {label}
      </AppText>
      <Icon name="right" />
    </Touchable>
  );
}

const NETWORK_NOTE = 'Il faut du réseau pour ouvrir ce lien.';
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
      <OpenRow label="Code source" role="link" hint={NETWORK_NOTE} onPress={open} />
      <AppText
        type="small"
        tone="inkSoft"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {NETWORK_NOTE}
      </AppText>
      <SpokenStatus sentence={hasFailed ? FAILED_LINK_TEXT : null}>
        {hasFailed && <AppText type="ui">{FAILED_LINK_TEXT}</AppText>}
      </SpokenStatus>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE[3] },
  label: { flexGrow: 1, flexShrink: 1 },
});
