import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { writeDate } from '../../churches/church-times';
import type { ChurchSource } from '../../churches/church-types';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';

type CreditLinkProps = { readonly address: string; readonly children: ReactNode };

/** Mention que la licence demande, avec son lien. */
export function CreditLink({ address, children }: CreditLinkProps) {
  return (
    <Touchable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(address)}
      style={styles.linkPlace}
    >
      <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.link}>
        {children}
      </AppText>
    </Touchable>
  );
}

type ChurchCreditsProps = {
  readonly sources: ReadonlySet<ChurchSource>;
  readonly releaseDate: string;
  readonly hasMap?: boolean;
};

/** D'où viennent les heures de cette liste, et le fond de la carte. */
export function ChurchCredits({ sources, releaseDate, hasMap = false }: ChurchCreditsProps) {
  const line = (key: string, words: ReactNode) => (
    <AppText key={key} type="small" family={FONT.text} tone="inkSoft">
      {words}
    </AppText>
  );
  return (
    <View style={styles.credits}>
      {line('check', 'Vérifiez avant de partir.')}
      {sources.has('m') &&
        line(
          'm',
          'Quatre églises de Montréal relevées à la main le 23 décembre 2026, sur les sites des paroisses et sur masstimes.org.',
        )}
      {sources.has('c') &&
        line('c', `Horaires relevés sur les sites des paroisses, au ${writeDate(releaseDate)} (ODbL) :`)}
      {sources.has('c') && <CreditLink address="https://confessio.fr">Confessio</CreditLink>}
      {sources.has('l') && (
        <CreditLink address="https://localmass.org/data">
          Data from LocalMass.org contributors and © OpenStreetMap contributors, ODbL
        </CreditLink>
      )}
      {(sources.has('e') || sources.has('i')) && (
        <CreditLink address="https://ember.dpgu.me/app/">Mass times from Ember</CreditLink>
      )}
      {hasMap && (
        <>
          <CreditLink address="https://openfreemap.org">Fond de carte : OpenFreeMap</CreditLink>
          <CreditLink address="https://www.openmaptiles.org/">© OpenMapTiles</CreditLink>
          <CreditLink address="https://www.openstreetmap.org/copyright">
            Données © les contributeurs d’OpenStreetMap
          </CreditLink>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  credits: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingTop: SPACE[5] },
  linkPlace: { alignSelf: 'flex-start', minHeight: TARGET.minimum },
  link: { textDecorationLine: 'underline' },
});
