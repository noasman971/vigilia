import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LECTIO_DAYS, restartLectio, setLectioDay } from '../../companion/diary';
import { toGravure, type LectioPlan } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useLectioPlan } from '../../companion/use-texts';
import { Engraving } from '../../gravures/engraving';
import { GRAVURE_RATIOS, type GravureName } from '../../gravures/gravure-names';
import { isPortrait } from '../../personal/personal-session';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { Fade } from '../../ui/fade';
import { Fold } from '../../ui/fold';
import { NumberedSteps } from '../../ui/numbered-steps';
import { PageHeader, PageText, ScrollPage, SectionTitle, useGoBack } from '../../ui/page';
import { PillButton, RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { countWords } from '../confession/fault-words';
import {
  groupLectioDays,
  LECTIO_COUNSELS,
  nameGroup,
  nameOldPassages,
  namePassage,
  readLectioDay,
  type LectioGroup,
} from './lectio-words';
import { useFindBook } from './use-lectio';

const PRESENTATION =
  'Prier avec la Bible : un passage de l’Ancien Testament, un chapitre du Nouveau, puis le silence. En 260 jours, toute la Bible est lue. Les psaumes sont dans les heures de l’office.';
const SOURCES = [
  'Le découpage des 260 jours vient du plan de lecture de Scriptura, la bibliothèque numérique de la Fraternité Saint-Pie X (scriptura.fsspx.org), version 1.2 du 26 décembre 2026.',
  'Le texte est celui de la Bible commentée de l’abbé Fillion.',
  'Les gravures de la Bible sont surtout de Gustave Doré (1866), avec quelques planches de Julius Schnorr von Carolsfeld (1860) et d’anciens graveurs. Toutes sont dans le domaine public.',
];
/** Le titre remonte sur le pied de la gravure. */
const HERO = { rise: 92, fadeFrom: 0.58, fadeTo: 0.9, leastRatio: 0.8 } as const;
const PILL_ALPHA = 'a8';

/** « Lectio divina » : le passage du jour, le chemin fait, les quatre temps, et le plan entier. */
export function LectioScreen() {
  const plan = useLectioPlan();
  if (plan === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Lectio divina" />}>
        <PageText>Le plan de lecture n’est pas dans cette version de l’app.</PageText>
      </ScrollPage>
    );
  }
  return <LectioPage plan={plan} />;
}

function LectioPage({ plan }: { readonly plan: LectioPlan }) {
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const [day, setDay] = useState(1);
  const [sheet, setSheet] = useState<'day' | 'sources' | null>(null);
  const readCount = Object.keys(lectio.read).length;
  return (
    <>
      <ScrollPage bottom="alone" isFullBleed>
        <Hero plan={plan} />
        {readCount === 0 ? (
          <View style={styles.presentation}>
            <PageText>{PRESENTATION}</PageText>
          </View>
        ) : (
          <Progress count={readCount} />
        )}
        <SectionTitle>Les quatre temps</SectionTitle>
        <NumberedSteps steps={LECTIO_COUNSELS} />
        <SectionTitle>Le plan</SectionTitle>
        <RowGroup>
          {groupLectioDays(plan).map((group) => (
            <Fold
              key={group.first}
              title={nameGroup(group, findBook)}
              text={`Jours ${group.first} à ${group.last}`}
              isInitiallyOpen={lectio.day >= group.first && lectio.day <= group.last}
            >
              <Days
                group={group}
                onPress={(next) => {
                  setDay(next);
                  setSheet('day');
                }}
              />
            </Fold>
          ))}
        </RowGroup>
        <View style={styles.sources}>
          <RowGroup>
            <Row title="D’où viennent le plan et les gravures" onPress={() => setSheet('sources')} />
          </RowGroup>
        </View>
      </ScrollPage>
      <DaySheet plan={plan} day={day} visible={sheet === 'day'} onClose={() => setSheet(null)} />
      <BottomSheet
        visible={sheet === 'sources'}
        title="Le plan et les gravures"
        variant="tall"
        onClose={() => setSheet(null)}
      >
        <View style={styles.texts}>
          {SOURCES.map((text) => (
            <AppText key={text} type="ui" family={FONT.text}>
              {text}
            </AppText>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

function Hero({ plan }: { readonly plan: LectioPlan }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { top } = useSafeAreaInsets();
  const { name } = useAppTheme();
  const ground = useSectionGround('brown');
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const isChurch = name === 'church';
  const day = readLectioDay(plan, lectio.day);
  const gravure: GravureName = day === null ? 'christ-roi' : toGravure(day.gravure, isPortrait);
  const isStarted = (lectio.steps[lectio.day] ?? 0) > 0;
  const color = { color: ground.onGround };
  return (
    <View style={{ backgroundColor: ground.ground }}>
      {!isChurch && (
        <View>
          <Engraving
            name={gravure}
            ink={ground.ink}
            ratio={Math.max(GRAVURE_RATIOS[gravure], HERO.leastRatio)}
          />
          <Fade color={ground.ground} from={HERO.fadeFrom} to={HERO.fadeTo} />
        </View>
      )}
      <View style={[styles.hero, isChurch ? { paddingTop: top + SPACE[18] } : styles.risen]}>
        <View style={[styles.pill, { backgroundColor: `#1c1813${PILL_ALPHA}` }]}>
          <AppText type="small" family={FONT.text} numerals="lining" style={color}>
            {`Lectio divina, ${day === null ? 'plan terminé' : `jour ${lectio.day} sur ${LECTIO_DAYS}`}`}
          </AppText>
        </View>
        <AppText type="day" heading style={color}>
          {day === null ? 'Toute la Bible est lue' : nameOldPassages(day, findBook)}
        </AppText>
        <AppText type="ui" family={FONT.text} style={color}>
          {day === null ? 'Deo gratias.' : `Puis ${namePassage(day.new, findBook)}`}
        </AppText>
        <View style={styles.start}>
          {day === null ? (
            <PillButton
              label="Recommencer au premier jour"
              paint={ground.pill}
              onPress={() => changeDiary(restartLectio)}
            />
          ) : (
            <>
              <PillButton
                label={isStarted ? 'Reprendre' : 'Commencer'}
                paint={ground.pill}
                onPress={() =>
                  router.navigate({ pathname: '/lecture/[jour]', params: { jour: String(lectio.day) } })
                }
              />
              <AppText type="ui" family={FONT.text} style={[color, styles.minutes]}>
                {`Environ ${day.minutes} min de lecture`}
              </AppText>
            </>
          )}
        </View>
      </View>
      <View style={[styles.back, { top: top + SPACE[2] }]}>
        <RoundButton icon="arrowLeft" label="Retour" isOnPicture onPress={goBack} />
      </View>
    </View>
  );
}

function Progress({ count }: { readonly count: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.progress}>
      <View style={[styles.track, { backgroundColor: colors.block }]}>
        <View
          style={[styles.done, { width: `${(100 * count) / LECTIO_DAYS}%`, backgroundColor: colors.rubric }]}
        />
      </View>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {`${countWords(count, 'jour')} sur ${LECTIO_DAYS}. Rien ne presse : on reprend où l’on s’était arrêté.`}
      </AppText>
    </View>
  );
}

type DaysProps = { readonly group: LectioGroup; readonly onPress: (day: number) => void };

function Days({ group: { first, last }, onPress }: DaysProps) {
  const { colors } = useAppTheme();
  const { lectio } = useDiary();
  return (
    <View style={styles.days}>
      {Array.from({ length: last - first + 1 }, (_, index) => first + index).map((day) => {
        const isRead = String(day) in lectio.read;
        return (
          <Touchable
            key={day}
            accessibilityLabel={`Jour ${day}${isRead ? ', lu' : ''}`}
            accessibilityState={{ selected: day === lectio.day }}
            onPress={() => onPress(day)}
            style={[
              styles.day,
              { backgroundColor: isRead ? colors.rubric : colors.background },
              day === lectio.day && { borderColor: colors.ink },
            ]}
          >
            <AppText type="label" family={FONT.touch} style={isRead && { color: colors.background }}>
              {String(day)}
            </AppText>
          </Touchable>
        );
      })}
    </View>
  );
}

type DaySheetProps = {
  readonly plan: LectioPlan;
  readonly day: number;
  readonly visible: boolean;
  readonly onClose: () => void;
};

/** Un jour du plan : le lire, ou reprendre d'ici. */
function DaySheet({ plan, day, visible, onClose }: DaySheetProps) {
  const router = useRouter();
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const found = readLectioDay(plan, day);
  return (
    <BottomSheet visible={visible} title={`Jour ${day}`} variant="tall" onClose={onClose}>
      <AppText type="ui" family={FONT.text}>
        {found === null
          ? ''
          : `${nameOldPassages(found, findBook)}, puis ${namePassage(found.new, findBook)}. Environ ${found.minutes} min de lecture.`}
      </AppText>
      <View style={styles.buttons}>
        {day !== lectio.day && (
          <PillButton
            label="Continuer d’ici"
            onPress={() => {
              changeDiary((diary) => setLectioDay(diary, day));
              onClose();
            }}
            style={WIDE_BUTTON}
          />
        )}
        <PillButton
          isMain
          label={String(day) in lectio.read ? 'Relire' : 'Lire'}
          onPress={() => {
            onClose();
            router.navigate({ pathname: '/lecture/[jour]', params: { jour: String(day) } });
          }}
          style={WIDE_BUTTON}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  presentation: { paddingTop: SPACE[4] },
  hero: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[6] },
  risen: { marginTop: -HERO.rise },
  pill: {
    alignSelf: 'flex-start',
    marginBottom: SPACE[2],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[1],
    borderRadius: RADIUS.round,
  },
  start: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[4],
    paddingTop: SPACE[3],
  },
  minutes: { flexShrink: 1 },
  back: { position: 'absolute', left: SPACE[3] },
  progress: { gap: SPACE[2], paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
  track: { height: 6, borderRadius: RADIUS.round, overflow: 'hidden' },
  done: { height: 6, borderRadius: RADIUS.round },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[2], paddingBottom: SPACE[4] },
  day: {
    flexBasis: '14%',
    flexGrow: 1,
    minHeight: TARGET.minimum,
    minWidth: TARGET.minimum,
    alignItems: 'center',
    borderWidth: STROKE.medium,
    borderColor: 'transparent',
    borderRadius: RADIUS.medium,
  },
  sources: { paddingTop: SPACE[4] },
  texts: { gap: SPACE[3] },
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[4] },
});
