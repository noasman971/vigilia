import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { DECADES, type Decade, type MysterySeries } from '../../devotions/rosary-steps';
import type { AppSettings } from '../../preferences/settings';
import { useSettings } from '../../preferences/settings-context';
import { ControlName } from '../../sheets/setting-controls';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { Segments, type Choice } from '../../ui/segments';
import { SwitchRow } from '../../ui/switch-row';
import { Touchable } from '../../ui/touchable';
import { describeMystery, nameMystery, SERIES_CHOICES } from './rosary-words';

const FORM_CHOICES: readonly Choice<AppSettings['rosaryForm']>[] = [
  { value: 'simple', label: 'Simplifié' },
  { value: 'full', label: 'Complet' },
];
const LANGUAGE_CHOICES: readonly Choice<AppSettings['rosaryLanguage']>[] = [
  { value: 'latin', label: 'Latin' },
  { value: 'french', label: 'Français' },
  { value: 'both', label: 'Les deux' },
];

type MysteriesSheetProps = {
  readonly visible: boolean;
  /** `null` : un chapelet sans mystères. */
  readonly series: MysterySeries | null;
  /** Dizaine en cours ; `null` avant et après. */
  readonly decade: Decade | null;
  /** Vrai : l'app a le français, et avec lui la forme complète. */
  readonly hasFrench: boolean;
  readonly onClose: () => void;
  /** Appelé une fois la feuille partie : une autre peut s'ouvrir. */
  readonly onClosed: () => void;
  readonly onChangeSeries: (series: MysterySeries) => void;
  readonly onChangeForm: (form: AppSettings['rosaryForm']) => void;
  readonly onGoToDecade: (decade: Decade) => void;
  readonly onRestart: () => void;
  /** Passe aux réglages de lecture : taille, interligne, lumière. */
  readonly onOpenTextSettings: () => void;
};

/** Feuille du chapelet : la série, un mystère où aller droit, la forme, la langue, le texte, la vibration, recommencer. */
export function MysteriesSheet(props: MysteriesSheetProps) {
  const { visible, series, decade, hasFrench, onClose, onClosed, onOpenTextSettings } = props;
  const { settings, updateSettings } = useSettings();
  const [isAsking, setAsking] = useState(false);
  /** Quitter la feuille renonce à recommencer : elle ne se rouvre pas sur la question. */
  const leaveBy = (leave: () => void) => () => {
    setAsking(false);
    leave();
  };
  const close = leaveBy(onClose);
  /** Change de place, et rend la page. */
  const leaveWith = (action: () => void) => {
    action();
    close();
  };
  return (
    <BottomSheet visible={visible} title="Chapelet" variant="tall" onClose={close} onClosed={onClosed}>
      <View style={styles.rows}>
        {series !== null && (
          <>
            <Field label="Mystères">
              <Segments
                label="Mystères"
                value={series}
                choices={SERIES_CHOICES}
                onChange={props.onChangeSeries}
                isCompact
              />
            </Field>
            <MysteryList
              series={series}
              current={decade}
              onChoose={(chosen) => leaveWith(() => props.onGoToDecade(chosen))}
            />
          </>
        )}
        {series !== null && hasFrench && (
          <Field label="Forme">
            <Segments
              label="Forme"
              value={settings.rosaryForm}
              choices={FORM_CHOICES}
              onChange={props.onChangeForm}
            />
          </Field>
        )}
        {hasFrench && (
          <Field label="Langue des prières">
            <Segments
              label="Langue des prières"
              value={settings.rosaryLanguage}
              choices={LANGUAGE_CHOICES}
              onChange={(rosaryLanguage) => updateSettings({ rosaryLanguage })}
            />
          </Field>
        )}
        <SwitchRow
          label="Texte de la prière"
          value={settings.showRosaryText}
          onChange={(showRosaryText) => updateSettings({ showRosaryText })}
          onText="Montré"
          offText="Masqué"
        />
        <SwitchRow
          label="Vibration à chaque grain"
          value={settings.rosaryVibration}
          onChange={(rosaryVibration) => updateSettings({ rosaryVibration })}
        />
        <Button label="Réglages de lecture" onPress={leaveBy(onOpenTextSettings)} style={styles.start} />
        {isAsking ? (
          <View style={styles.field}>
            <AppText type="ui">Votre place dans ce chapelet sera oubliée.</AppText>
            <Button label="Oui, reprendre au début" onPress={() => leaveWith(props.onRestart)} />
          </View>
        ) : (
          <Button label="Recommencer" onPress={() => setAsking(true)} style={styles.start} />
        )}
      </View>
    </BottomSheet>
  );
}

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.field}>
      <ControlName type="small" family={FONT.text} tone="inkSoft">
        {label}
      </ControlName>
      {children}
    </View>
  );
}

type MysteryListProps = {
  readonly series: MysterySeries;
  readonly current: Decade | null;
  readonly onChoose: (decade: Decade) => void;
};

/** Les cinq mystères de la série : toucher l'un d'eux y mène droit. */
function MysteryList({ series, current, onChoose }: MysteryListProps) {
  const { colors } = useAppTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.list, { backgroundColor: colors.block }]}>
      {DECADES.map((decade) => (
        <Touchable
          key={decade}
          accessibilityRole="radio"
          accessibilityLabel={`${describeMystery(series, decade)} : ${nameMystery(series, decade)}`}
          accessibilityState={{ checked: decade === current }}
          onPress={() => onChoose(decade)}
          style={[styles.mystery, decade > 1 && [styles.ruled, { borderColor: colors.hairline }]]}
        >
          <AppText type="label" numerals="lining" tone="inkSoft">
            {String(decade)}
          </AppText>
          <AppText
            type="label"
            family={decade === current ? FONT.touchStrong : FONT.touch}
            style={styles.mysteryName}
          >
            {nameMystery(series, decade)}
          </AppText>
          {decade === current && <Icon name="check" size={20} color={colors.ink} />}
        </Touchable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[3] },
  field: { gap: SPACE[2] },
  start: { alignSelf: 'flex-start' },
  list: { paddingHorizontal: SPACE[4], borderRadius: RADIUS.card, overflow: 'hidden' },
  mystery: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    paddingVertical: SPACE[2],
  },
  ruled: { borderTopWidth: STROKE.hair },
  mysteryName: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
