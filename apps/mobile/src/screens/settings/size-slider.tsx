import { useRef, useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import { PRAYER_SIZES } from '../../preferences/settings';
import { useSettingControls } from '../../preferences/settings-context';
import { describePrayerSize } from '../../sheets/setting-choices';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { findStop } from './size-stop';

const KNOB = 28;
const TRACK = 3;
const STEPS = [
  { name: 'decrement', label: 'Plus petit' },
  { name: 'increment', label: 'Plus grand' },
] as const;

/**
 * Taille du texte prié : un curseur entre un petit et un grand A. Il suit le doigt de côté ; de haut en bas, la page
 * reprend le geste et défile. Le lecteur d'écran l'augmente et le diminue par ses propres gestes.
 */
export function SizeSlider() {
  const { colors } = useAppTheme();
  const { settings, updateSettings } = useSettingControls();
  const [width, setWidth] = useState(0);
  const start = useRef({ left: 0, x: 0, y: 0 });
  const stop = PRAYER_SIZES.indexOf(settings.prayerSize);
  const travel = Math.max(0, width - KNOB);
  const place = (travel * stop) / (PRAYER_SIZES.length - 1);

  const choose = (next: number) => {
    const prayerSize = PRAYER_SIZES[next];
    if (prayerSize !== undefined && prayerSize !== settings.prayerSize) updateSettings({ prayerSize });
  };
  const follow = (pageX: number) =>
    choose(findStop(pageX - start.current.left - KNOB / 2, travel, PRAYER_SIZES.length));
  const grant = ({ nativeEvent: { pageX, pageY, locationX } }: GestureResponderEvent) => {
    start.current = { left: pageX - locationX, x: pageX, y: pageY };
  };
  const move = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const { x, y } = start.current;
    if (Math.abs(pageX - x) > Math.abs(pageY - y)) follow(pageX);
  };
  const step = ({ nativeEvent }: AccessibilityActionEvent) =>
    choose(stop + (nativeEvent.actionName === 'increment' ? 1 : -1));
  return (
    <View style={styles.line}>
      <Letter size={18} />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Taille du texte"
        accessibilityValue={{ text: describePrayerSize(settings.prayerSize) }}
        accessibilityActions={STEPS}
        onAccessibilityAction={step}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={grant}
        onResponderMove={move}
        onResponderRelease={({ nativeEvent }) => follow(nativeEvent.pageX)}
        style={styles.area}
      >
        <View pointerEvents="none" style={[styles.track, { backgroundColor: colors.hairline }]} />
        <View
          pointerEvents="none"
          style={[styles.track, { width: place + KNOB / 2, backgroundColor: colors.rubric }]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.knob,
            { left: place, backgroundColor: colors.background, borderColor: colors.rubric },
          ]}
        />
      </View>
      <Letter size={33} />
    </View>
  );
}

/** « A » au bout du curseur : un dessin, muet pour le lecteur d'écran. */
function Letter({ size }: { readonly size: number }) {
  return (
    <AppText
      type="ui"
      family={FONT.text}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ fontSize: size, lineHeight: size * 1.2 }}
    >
      A
    </AppText>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE[4], paddingHorizontal: SPACE[5] },
  area: { flex: 1, height: TARGET.normal, justifyContent: 'center' },
  track: { position: 'absolute', left: 0, width: '100%', height: TRACK, borderRadius: RADIUS.round },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderWidth: STROKE.medium,
    borderRadius: RADIUS.round,
  },
});
