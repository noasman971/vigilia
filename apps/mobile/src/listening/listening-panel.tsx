import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useBottomSpace } from '../navigation/use-bottom-space';
import { useSettings } from '../preferences/settings-context';
import { useScreenAwake } from '../reading/use-screen-awake';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE } from '../theme/tokens';
import { AppText } from '../ui/app-text';
import { describePanelMove } from '../ui/panel-move';
import { RoundButton } from '../ui/pills';
import { Touchable } from '../ui/touchable';
import { listeningPlayer } from './device-player';
import { ListeningProblemSheet, ListeningSettingsSheet } from './listening-sheets';
import { formatRate, sayRate } from './listening-words';
import type { Listening } from './use-listening';

type ListeningPanelProps = {
  readonly listening: Listening;
  /** Vrai : l'écran a sa propre barre d'onglets sous le panneau. */
  readonly hasTabsBelow?: boolean;
  /** Vrai : un autre panneau prend sa place ; la voix continue. */
  readonly isCovered?: boolean;
};

/** Commandes de l'écoute, au bas de la page, sur la barre d'onglets et de la même couleur, comme les versets choisis. */
export function ListeningPanel({ listening, hasTabsBelow = false, isCovered = false }: ListeningPanelProps) {
  const { duration } = useAppTheme();
  const { isOpen, status, hasNext, problem } = listening;
  const [isSetting, setSetting] = useState(false);
  // Au chapitre suivant, une page neuve : le panneau y est déjà.
  const [isAlreadyThere] = useState(isOpen);
  const move = describePanelMove(duration.page > 0);
  return (
    <>
      {isOpen && !isCovered && (
        <Animated.View {...move} entering={isAlreadyThere ? undefined : move.entering}>
          <Commands {...{ status, hasTabsBelow }} onOpenSettings={() => setSetting(true)} />
        </Animated.View>
      )}
      {isOpen && <ListeningGuard isPlaying={status === 'playing'} />}
      <ListeningSettingsSheet
        visible={isOpen && isSetting}
        hasNext={hasNext}
        onClose={() => setSetting(false)}
      />
      <ListeningProblemSheet problem={problem} />
    </>
  );
}

/** L'écran reste allumé pendant l'écoute ; un appel, l'écran verrouillé ou une autre app mettent la voix en pause. */
function ListeningGuard({ isPlaying }: { readonly isPlaying: boolean }) {
  useScreenAwake(isPlaying, 'listening');
  useEffect(() => {
    const { remove } = AppState.addEventListener('change', (state) => {
      if (state !== 'active') listeningPlayer.interrupt();
    });
    return remove;
  }, []);
  return null;
}

type CommandsProps = {
  readonly status: Listening['status'];
  readonly hasTabsBelow: boolean;
  readonly onOpenSettings: () => void;
};

function Commands({ status, hasTabsBelow, onOpenSettings }: CommandsProps) {
  const { colors } = useAppTheme();
  const { tabSpace } = useBottomSpace();
  const { listeningRate } = useSettings().settings;
  const isPlaying = status === 'playing';
  const color = colors.onRim;
  return (
    <View style={[styles.panel, { backgroundColor: colors.rim, paddingBottom: hasTabsBelow ? 0 : tabSpace }]}>
      <View style={styles.commands}>
        <Touchable accessibilityLabel={sayRate(listeningRate)} onPress={onOpenSettings} style={styles.rate}>
          <AppText type="label" style={{ color }}>
            {formatRate(listeningRate)}
          </AppText>
        </Touchable>
        <RoundButton
          {...{ color, icon: 'previousSentence', label: 'Phrase d’avant' }}
          onPress={() => listeningPlayer.skip(-1)}
        />
        <RoundButton
          {...{ color, icon: isPlaying ? 'pause' : 'play', label: isPlaying ? 'Pause' : 'Reprendre' }}
          onPress={isPlaying ? listeningPlayer.pause : listeningPlayer.resume}
        />
        <RoundButton
          {...{ color, icon: 'nextSentence', label: 'Phrase d’après' }}
          onPress={() => listeningPlayer.skip(1)}
        />
        <RoundButton
          {...{ color, icon: 'close', label: 'Arrêter la lecture' }}
          onPress={() => listeningPlayer.stop()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderTopLeftRadius: RADIUS.large, borderTopRightRadius: RADIUS.large },
  commands: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE[2],
    paddingVertical: SPACE[2],
  },
  rate: { alignItems: 'center', minWidth: SPACE[14], borderRadius: RADIUS.round },
});
