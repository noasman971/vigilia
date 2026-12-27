import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { COMMENTATORS } from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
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
import { SizeSlider } from '../settings/size-slider';
import type { VerseLayout } from './bible-notes';
import { COMMENTATOR_WORDS, hasCommentaries } from './commentators';
import type { Opening } from './opening';
import { PSALMS, type Reading, type Shelf } from './shelf';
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
  const hasComments = hasCommentaries(useLibrary());
  return (
    <BottomSheet
      visible={visible}
      title={hasComments ? TITLES.options : TITLES[kind]}
      variant="tall"
      onClose={onClose}
    >
      {hasComments ? (
        <ReadingOptions {...props} />
      ) : kind === 'options' ? (
        <Options {...props} />
      ) : (
        <Versions {...props} />
      )}
    </BottomSheet>
  );
}

/** Avec des commentaires, une seule feuille : la version, le commentaire, la taille, la mise en page. */
function ReadingOptions(props: BibleSheetProps) {
  const { shelf, opening, layout, onChooseVersion, onChooseLayout } = props;
  const { reading, book } = opening;
  const { commentator: chosen } = useDiary();
  const isPsalter = book.id === PSALMS;
  return (
    <View style={styles.rows}>
      <Setting label="Version" isQuiet>
        <Choices>
          {shelf.offered
            .filter((other) => other.countChapters(book.id) > 0)
            .map((other, index) => (
              <ChoiceRow
                key={other.bible.id}
                name={other.bible.name}
                detail={other.bible.detail}
                isChosen={other === reading}
                isFirst={index === 0}
                onPress={() => onChooseVersion(other)}
              />
            ))}
        </Choices>
      </Setting>
      <Setting label="Commentaire" isQuiet>
        <Choices>
          {COMMENTATORS.map((commentator, index) => (
            <ChoiceRow
              key={commentator}
              name={COMMENTATOR_WORDS[commentator].name}
              detail={COMMENTATOR_WORDS[commentator].detail}
              isChosen={commentator === chosen}
              isFirst={index === 0}
              // Retoucher le commentaire choisi l'enlève : le texte se lit alors seul.
              onPress={() =>
                changeDiary((diary) => ({
                  ...diary,
                  commentator: commentator === chosen ? null : commentator,
                }))
              }
            />
          ))}
        </Choices>
      </Setting>
      <Setting label="Taille du texte" isQuiet>
        <SizeSlider />
      </Setting>
      {!isPsalter && (
        <Setting label="Versets" isQuiet>
          <Segments label="Versets" value={layout} choices={LAYOUTS} onChange={onChooseLayout} />
        </Setting>
      )}
    </View>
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
  const { reading, book } = opening;
  const readable = shelf.all.filter((other) => other.countChapters(book.id) > 0);
  const others = shelf.offered.filter((other) => other !== reading);
  const seconds: readonly Choice<BibleId>[] = [
    { value: NONE, label: 'Aucune' },
    ...others.map(({ bible }) => ({ value: bible.id, label: nameVersion(bible) })),
  ];
  return (
    <View style={styles.rows}>
      <Choices>
        {readable.map((other, index) => (
          <ChoiceRow
            key={other.bible.id}
            name={other.bible.name}
            detail={other.bible.detail}
            isChosen={other === reading}
            isFirst={index === 0}
            onPress={() => onChooseVersion(other)}
          />
        ))}
      </Choices>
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

function Choices({ children }: { readonly children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, { backgroundColor: colors.block, borderColor: colors.hairline }]}
    >
      {children}
    </View>
  );
}

type ChoiceRowProps = {
  readonly name: string;
  readonly detail: string;
  readonly isChosen: boolean;
  readonly isFirst: boolean;
  readonly onPress: () => void;
};

function ChoiceRow({ name, detail, isChosen, isFirst, onPress }: ChoiceRowProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityRole="radio"
      accessibilityLabel={`${name}. ${detail}`}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      style={[styles.version, !isFirst && { borderTopWidth: STROKE.hair, borderColor: colors.hairline }]}
    >
      <View style={styles.words}>
        <AppText type="label">{name}</AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {detail}
        </AppText>
      </View>
      {isChosen && <Icon name="check" color={colors.rubric} />}
    </Touchable>
  );
}

type SettingProps = {
  readonly label: string;
  /** Vrai : un petit nom, au-dessus d'une liste. */
  readonly isQuiet?: boolean;
  readonly children: ReactNode;
};

function Setting({ label, isQuiet = false, children }: SettingProps) {
  return (
    <View style={styles.setting}>
      <ControlName
        type={isQuiet ? 'small' : 'label'}
        {...(isQuiet ? { family: FONT.text, tone: 'inkSoft' } : {})}
      >
        {label}
      </ControlName>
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
