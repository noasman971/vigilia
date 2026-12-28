import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { EMPTY_DIARY, type Commentator } from '../../companion/diary';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { Bible, BibleId, BookId } from '../../library/library-types';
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
import { chooseOpened, COMMENTATOR_WORDS, hasCommentaries, listCommentators } from './commentators';
import type { Opening } from './opening';
import { PSALMS, type Reading, type Shelf } from './shelf';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';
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
  const library = useLibrary();
  const hasComments = useMemo(() => hasCommentaries(library), [library]);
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

/** Avec des commentaires, une seule feuille : les versions, le commentaire, la taille, la mise en page. */
function ReadingOptions(props: BibleSheetProps) {
  const { opening, layout, onChooseLayout, onKeptVerses } = props;
  const { book } = opening;
  return (
    <View style={styles.rows}>
      <Setting label="Version" isQuiet>
        <VersionChoices {...props} />
      </Setting>
      <SecondVersion {...props} isQuiet />
      <CommentatorChoices book={book.id} />
      <Setting label="Taille du texte" isQuiet>
        <SizeSlider />
      </Setting>
      <Setting label="Interligne" isQuiet>
        <SettingSegments settingKey="leading" label="Interligne" />
      </Setting>
      {book.id !== PSALMS && (
        <Setting label="Versets" isQuiet>
          <Segments label="Versets" value={layout} choices={LAYOUTS} onChange={onChooseLayout} />
        </Setting>
      )}
      <SheetLink icon="bookmark" label="Mes versets" onPress={onKeptVerses} />
    </View>
  );
}

/**
 * Commentateur des icônes. Dans un évangile, les Pères seuls : les autres se choisissent dans la feuille d'un verset.
 * Retoucher le commentaire choisi cache les icônes : le texte se lit alors seul. Les Pères se montrent ou se cachent sans
 * changer le commentateur choisi pour le reste de la Bible.
 */
function CommentatorChoices({ book }: { readonly book: BookId }) {
  const library = useLibrary();
  const { commentator: chosen } = useDiary();
  const { areCommentsHidden = false } = useBibleNotes();
  const opened = chooseOpened(library, chosen, book);
  const isForFathers = opened === 'peres';
  const offered = isForFathers ? [opened] : listCommentators(library, book);
  const current = chosen === null || areCommentsHidden ? null : opened;
  if (offered.length === 0) return null;
  const choose = (commentator: Commentator) => {
    const isHiding = commentator === current;
    changeBibleNotes((notes) => ({ ...notes, areCommentsHidden: isHiding }));
    if (isHiding) return;
    changeDiary((diary) => ({
      ...diary,
      commentator: isForFathers ? (diary.commentator ?? EMPTY_DIARY.commentator) : commentator,
    }));
  };
  return (
    <Setting label="Commentaire" isQuiet>
      <Choices>
        {offered.map((commentator, index) => (
          <ChoiceRow
            key={commentator}
            name={COMMENTATOR_WORDS[commentator].name}
            detail={COMMENTATOR_WORDS[commentator].detail}
            isChosen={commentator === current}
            isFirst={index === 0}
            onPress={() => choose(commentator)}
          />
        ))}
      </Choices>
    </Setting>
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
  return (
    <View style={styles.rows}>
      <VersionChoices {...props} />
      <SecondVersion {...props} />
    </View>
  );
}

function VersionChoices({ shelf, opening: { reading, book }, onChooseVersion }: BibleSheetProps) {
  const readable = shelf.all.filter((other) => other.countChapters(book.id) > 0);
  return (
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
  );
}

function SecondVersion(props: BibleSheetProps & { readonly isQuiet?: boolean }) {
  const { shelf, opening, second, isQuiet, onChooseSecond } = props;
  const others = shelf.offered.filter((other) => other !== opening.reading);
  const seconds: readonly Choice<BibleId>[] = [
    { value: NONE, label: 'Aucune' },
    ...others.map(({ bible }) => ({ value: bible.id, label: nameVersion(bible) })),
  ];
  if (others.length === 0) return null;
  return (
    <Setting label="Lire deux versions côte à côte" isQuiet={isQuiet}>
      <Segments
        label="Seconde version"
        value={second?.id ?? NONE}
        choices={seconds}
        onChange={(id) => onChooseSecond(id === NONE ? null : id)}
        isCompact
      />
    </Setting>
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
