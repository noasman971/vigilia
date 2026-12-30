import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LECTIO_DAYS, restartLectio, setLectioDay } from '../../companion/diary';
import { toGravure, type LectioPlan } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useLectioPlan } from '../../companion/use-texts';
import { GRAVURE_RATIOS, type GravureName } from '../../gravures/gravure-names';
import { isPortrait } from '../../personal/personal-session';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { WIDE_BUTTON } from '../../ui/button-line';
import { Fold } from '../../ui/fold';
import { NumberedSteps } from '../../ui/numbered-steps';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { Touchable } from '../../ui/touchable';
import { countWords } from '../confession/fault-words';
import { LectioHero } from './lectio-hero';
import {
  groupLectioDays,
  LECTIO_COUNSELS,
  nameGroup,
  nameOldPassages,
  namePassage,
  presentPlan,
  readLectioDay,
  type LectioGroup,
} from './lectio-words';
import { useFindBook } from './use-lectio';

/** Une planche entière, sans que la plus haute prenne tout l'écran. */
const LEAST_RATIO = 0.8;
const fitGravure = (name: GravureName): number => Math.max(GRAVURE_RATIOS[name], LEAST_RATIO);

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
  const [isDayOpen, setDayOpen] = useState(false);
  const readCount = Object.keys(lectio.read).length;
  return (
    <>
      <ScrollPage bottom="alone" isFullBleed>
        <Hero plan={plan} />
        {readCount === 0 ? (
          <View style={styles.presentation}>
            <PageText>{presentPlan(plan)}</PageText>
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
                  setDayOpen(true);
                }}
              />
            </Fold>
          ))}
        </RowGroup>
      </ScrollPage>
      <DaySheet plan={plan} day={day} visible={isDayOpen} onClose={() => setDayOpen(false)} />
    </>
  );
}

function Hero({ plan }: { readonly plan: LectioPlan }) {
  const router = useRouter();
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const day = readLectioDay(plan, lectio.day);
  if (day === null) {
    return (
      <LectioHero
        gravure="christ-roi"
        ratio={fitGravure('christ-roi')}
        pill="Lectio divina, plan terminé"
        title="Toute la Bible est lue"
        text="Deo gratias."
        button="Recommencer au premier jour"
        onPress={() => changeDiary(restartLectio)}
      />
    );
  }
  const gravure = toGravure(day.gravure, isPortrait);
  return (
    <LectioHero
      gravure={gravure}
      ratio={fitGravure(gravure)}
      pill={`Lectio divina, jour ${lectio.day} sur ${LECTIO_DAYS}`}
      title={nameOldPassages(day, findBook)}
      text={`Puis ${namePassage(day.new, findBook)}`}
      button={(lectio.steps[lectio.day] ?? 0) > 0 ? 'Reprendre' : 'Commencer'}
      onPress={() => router.navigate({ pathname: '/lecture/[jour]', params: { jour: String(lectio.day) } })}
      aside={`Environ ${day.minutes} min de lecture`}
    />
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
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[4] },
});
