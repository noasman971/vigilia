import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Bible, BibleId } from '../../library/library-types';
import { ControlName, PrayerSizeStepper, SettingSegments } from '../../sheets/setting-controls';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Icon, type IconName } from '../../ui/icon';
import { Segments, type Choice } from '../../ui/segments';
import { Touchable } from '../../ui/touchable';
import type { VerseLayout } from './bible-notes';
import type { Opening } from './opening';
import type { Reading, Shelf } from './shelf';
import { nameVersion, nameVersions } from './version-name';

export type BibleSheetKind = 'options' | 'versions';

const TITLES: Readonly<Record<BibleSheetKind, string>> = { options: 'Lecture', versions: 'Versions' };
const LAYOUTS: readonly Choice<VerseLayout>[] = [
  { value: 'flow', label: 'À la suite' },
  { value: 'lines', label: 'Un par ligne' },
];
/** Aucune seconde Bible. */
const NONE = '';

type BibleSheetProps = {
  readonly visible: boolean;
  readonly kind: BibleSheetKind;
  readonly shelf: Shelf;
  readonly opening: Opening;
  readonly second: Bible | null;
  readonly layout: VerseLayout;
  readonly onVersions: () => void;
  readonly onChooseVersion: (reading: Reading) => void;
  readonly onChooseSecond: (bible: BibleId | null) => void;
  readonly onChooseLayout: (layout: VerseLayout) => void;
  readonly onKeptVerses: () => void;
  readonly onClose: () => void;
};

/** Feuille de lecture : la version, la mise en page, la taille, la lumière. Une seule fenêtre pour les deux listes. */
export function BibleSheet(props: BibleSheetProps) {
  const { visible, kind, onClose } = props;
  return (
    <BottomSheet visible={visible} title={TITLES[kind]} variant="tall" onClose={onClose}>
      {kind === 'options' ? <Options {...props} /> : <Versions {...props} />}
    </BottomSheet>
  );
}

function Options(props: BibleSheetProps) {
  const { opening, second, layout, onVersions, onChooseLayout, onKeptVerses } = props;
  return (
    <View style={styles.rows}>
      <SheetLink
        icon="bible"
        label="Version"
        text={nameVersions(opening.reading.bible, second)}
        onPress={onVersions}
      />
      <Setting label="Versets">
        <Segments label="Versets" value={layout} choices={LAYOUTS} onChange={onChooseLayout} />
      </Setting>
      <Setting label="Taille du texte">
        <PrayerSizeStepper />
      </Setting>
      <Setting label="Interligne">
        <SettingSegments settingKey="leading" label="Interligne" />
      </Setting>
      <Setting label="Lumière">
        <SettingSegments settingKey="theme" label="Thème" />
      </Setting>
      <SheetLink icon="bookmark" label="Mes versets" onPress={onKeptVerses} />
    </View>
  );
}

/** Bibles à lire, puis celle qui se lit dessous. */
function Versions(props: BibleSheetProps) {
  const { shelf, opening, second, onChooseVersion, onChooseSecond } = props;
  const { colors } = useAppTheme();
  const { reading, book } = opening;
  const readable = shelf.all.filter((other) => other.countChapters(book.id) > 0);
  const others = shelf.offered.filter((other) => other !== reading);
  const seconds: readonly Choice<BibleId>[] = [
    { value: NONE, label: 'Aucune' },
    ...others.map(({ bible }) => ({ value: bible.id, label: nameVersion(bible) })),
  ];
  return (
    <View style={styles.rows}>
      <View
        accessibilityRole="radiogroup"
        style={[styles.group, { backgroundColor: colors.block, borderColor: colors.hairline }]}
      >
        {readable.map((other, index) => (
          <VersionRow
            key={other.bible.id}
            bible={other.bible}
            isChosen={other === reading}
            isFirst={index === 0}
            onPress={() => onChooseVersion(other)}
          />
        ))}
      </View>
      {others.length > 0 && (
        <Setting label="Lire deux versions côte à côte">
          <Segments
            label="Seconde version"
            value={second?.id ?? NONE}
            choices={seconds}
            onChange={(id) => onChooseSecond(id === NONE ? null : id)}
            isCompact
          />
        </Setting>
      )}
    </View>
  );
}

type VersionRowProps = {
  readonly bible: Bible;
  readonly isChosen: boolean;
  readonly isFirst: boolean;
  readonly onPress: () => void;
};

function VersionRow({ bible, isChosen, isFirst, onPress }: VersionRowProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityLabel={`${bible.name}. ${bible.detail}`}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      style={[styles.version, !isFirst && { borderTopWidth: STROKE.hair, borderColor: colors.hairline }]}
    >
      <View style={styles.words}>
        <AppText type="label">{bible.name}</AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {bible.detail}
        </AppText>
      </View>
      {isChosen && <Icon name="check" color={colors.rubric} />}
    </Touchable>
  );
}

function Setting({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <ControlName type="label">{label}</ControlName>
      {children}
    </View>
  );
}

type SheetLinkProps = {
  readonly icon: IconName;
  readonly label: string;
  readonly text?: string;
  readonly onPress: () => void;
};

function SheetLink({ icon, label, text, onPress }: SheetLinkProps) {
  return (
    <Touchable onPress={onPress} style={styles.link}>
      <Icon name={icon} />
      <View style={styles.words}>
        <AppText type="label">{label}</AppText>
        {text !== undefined && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {text}
          </AppText>
        )}
      </View>
      <Icon name="right" size={20} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[4] },
  setting: { gap: SPACE[2] },
  group: { paddingHorizontal: SPACE[4], borderRadius: RADIUS.card, overflow: 'hidden' },
  version: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    minHeight: 62,
    paddingVertical: SPACE[2],
  },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 2 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[3] },
});
