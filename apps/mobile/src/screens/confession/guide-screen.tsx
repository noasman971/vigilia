import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { findPrayer } from '../../companion/texts';
import { useDiary } from '../../companion/use-diary';
import { useDevotions, useExamination } from '../../companion/use-texts';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText, TextSpan } from '../../ui/app-text';
import { PageHeader, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { DiaryNotice } from './diary-notice';
import { describeSince, listFaults } from './fault-words';

const Strong = ({ children }: { readonly children: string }) => (
  <TextSpan family={FONT.textSemiBold}>{children}</TextSpan>
);

/** « Se confesser pas à pas » : ce que l'on fait et ce que l'on dit, dans l'ordre. */
export function ConfessionGuideScreen() {
  const { ink } = useSectionGround('purple');
  const { shape } = useAppTheme();
  const today = useToday();
  const { faults, lastConfession } = useDiary();
  const devotions = useDevotions();
  const contrition = findPrayer(devotions, 'contr')?.french;
  const thanks = findPrayer(devotions, 'apresconf')?.french;
  const listed = [...listFaults(useExamination(), faults)].sort(
    (one, other) => Number(other.isGrave) - Number(one.isGrave),
  );
  const steps: readonly ReactNode[] = [
    <>
      {'Entrez et mettez-vous à genoux. Faites le signe de la croix et dites : '}
      <Strong>« Bénissez-moi, mon Père, parce que j’ai péché. »</Strong>
    </>,
    <>
      {'Dites depuis quand vous ne vous êtes pas confessé.'}
      {lastConfession !== '' && <Strong>{` C’était ${describeSince(lastConfession, today)}.`}</Strong>}
    </>,
    'Avouez vos péchés simplement, les plus graves d’abord.',
    <>
      {'Terminez : '}
      <Strong>« Je m’accuse aussi de tous les péchés que j’ai oubliés. »</Strong>
      {' Écoutez les conseils du prêtre et la pénitence qu’il vous donne.'}
    </>,
    contrition === undefined ? (
      'Dites l’acte de contrition.'
    ) : (
      <>
        {'Dites l’acte de contrition : '}
        <Strong>{`« ${contrition} »`}</Strong>
      </>
    ),
    <>
      {'Le prêtre donne l’absolution. Faites le signe de la croix et répondez : '}
      <Strong>« Ainsi soit-il. »</Strong>
    </>,
    `Accomplissez votre pénitence dès que possible, et remerciez Dieu${thanks === undefined ? '.' : ` : ${thanks}`}`,
  ];
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Se confesser pas à pas" />}>
      <DiaryNotice />
      <PictureFigure gravure="confession" focus={[50, 42]} ink={ink} />
      <View style={styles.steps}>
        {steps.map((step, index) => (
          <View key={index} style={styles.step}>
            <AppText
              type="label"
              tone="rubric"
              style={[styles.number, { width: SPACE[5] * shape.fontScale }]}
            >
              {`${index + 1}.`}
            </AppText>
            <View style={styles.words}>
              <AppText type="ui" family={FONT.text}>
                {step}
              </AppText>
              {index === 2 &&
                listed.map(({ id, text, count }) => (
                  <AppText key={id} type="ui" family={FONT.text} style={styles.fault}>
                    {`• ${text}${count > 1 ? `, ${count} fois` : ''}`}
                  </AppText>
                ))}
            </View>
          </View>
        ))}
      </View>
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  steps: { gap: SPACE[4], paddingHorizontal: SPACE[5] },
  step: { flexDirection: 'row', gap: SPACE[2] },
  number: { paddingTop: 2 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: SPACE[2] },
  fault: { paddingLeft: SPACE[3] },
});
