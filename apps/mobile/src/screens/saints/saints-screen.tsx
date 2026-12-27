import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDevotions } from '../../companion/use-texts';
import { Engraving } from '../../gravures/engraving';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { CoverHeader, PageText, ScrollPage } from '../../ui/page';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import { findSaintPicture, readSaintDay } from './saint-pictures';

/** « Les saints » : leur vie, jour après jour. */
export function SaintsScreen() {
  const router = useRouter();
  const ground = useSectionGround('rose');
  const devotions = useDevotions();
  return (
    <ScrollPage bottom="alone" isFullBleed>
      <CoverHeader title="Les saints" gravure="f-toussaint" focus={[50, 40]} ground={ground} />
      <View style={styles.list}>
        {devotions === null ? (
          <PageText>Les vies de saints ne sont pas dans cette version de l’app.</PageText>
        ) : (
          <RowGroup>
            {devotions.saints.map(({ day, name, detail }) => {
              const { number, month } = readSaintDay(day);
              const picture = findSaintPicture(day);
              return (
                <Row
                  key={day}
                  title={name}
                  text={detail}
                  before={
                    <>
                      <RowDate day={number}>
                        <AppText type="tab" family={FONT.text} tone="inkSoft">
                          {month}
                        </AppText>
                      </RowDate>
                      {picture !== null && (
                        <Engraving name={picture} ink={ground.ink} style={styles.picture} />
                      )}
                    </>
                  }
                  onPress={() => router.navigate({ pathname: '/saint/[jour]', params: { jour: day } })}
                />
              );
            })}
          </RowGroup>
        )}
      </View>
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: SPACE[4] },
  picture: { width: 46, height: 46, borderRadius: 10 },
});
