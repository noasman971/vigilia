import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { writeDate } from '../../churches/church-times';
import type { ChurchSource } from '../../churches/church-types';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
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

export const MAP_COPYRIGHT = {
  words: '© les contributeurs d’OpenStreetMap',
  address: 'https://www.openstreetmap.org/copyright',
} as const;

/** Ouvre les sources quand aucune carte ne porte leur mention. */
export function SourcesLink({ onPress }: { readonly onPress: () => void }) {
  return (
    <Touchable onPress={onPress} style={styles.linkPlace}>
      <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.link}>
        Sources des horaires
      </AppText>
    </Touchable>
  );
}

type MapSourcesProps = {
  readonly visible: boolean;
  /** Faux : aucun fond de carte, donc aucun crédit pour lui. */
  readonly hasMap: boolean;
  /** Relevés des églises montrées. */
  readonly sources: ReadonlySet<ChurchSource>;
  /** Jour des horaires de Confessio. */
  readonly timesDate: string;
  readonly onClose: () => void;
};

/** Ce que l'écran prend à OpenStreetMap ; vide : rien. */
function describeMapData(hasMap: boolean, hasTraditional: boolean): string {
  if (!hasMap) return hasTraditional ? 'Messes traditionnelles' : '';
  return hasTraditional ? 'Carte et messes traditionnelles' : 'Carte';
}

/** D'où viennent les horaires, et la carte s'il y en a une. */
export function MapSources({ visible, hasMap, sources, timesDate, onClose }: MapSourcesProps) {
  const mapData = describeMapData(hasMap, sources.has('o'));
  const title = hasMap ? 'Sources de la carte' : 'Sources des horaires';
  return (
    <BottomSheet visible={visible} title={title} variant="half" onClose={onClose}>
      <View style={styles.credits}>
        {sources.has('c') && (
          <CreditLink address="https://confessio.fr">
            {`Horaires : Confessio, au ${writeDate(timesDate)} (ODbL)`}
          </CreditLink>
        )}
        {sources.has('l') && (
          <CreditLink address="https://localmass.org/data">
            Data from LocalMass.org contributors and © OpenStreetMap contributors, ODbL
          </CreditLink>
        )}
        {sources.has('p') && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            Horaires lus par Vigilia sur les sites des paroisses ; liste des églises : Ember.
          </AppText>
        )}
        {(['p', 'e', 'i'] as const).some((source) => sources.has(source)) && (
          <CreditLink address="https://ember.dpgu.me/app/">Mass times from Ember</CreditLink>
        )}
        {mapData !== '' && (
          <CreditLink address={MAP_COPYRIGHT.address}>
            {`${mapData} : ${MAP_COPYRIGHT.words} (ODbL)`}
          </CreditLink>
        )}
        {hasMap && (
          <>
            <CreditLink address="https://openfreemap.org">Fond de carte : OpenFreeMap</CreditLink>
            <CreditLink address="https://www.openmaptiles.org/">© OpenMapTiles</CreditLink>
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  credits: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[5] },
  linkPlace: { alignSelf: 'flex-start', minHeight: TARGET.minimum },
  link: { textDecorationLine: 'underline' },
});
