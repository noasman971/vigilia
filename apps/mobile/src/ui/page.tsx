/** Charpente d'un écran de la maquette : page qui défile, en-têtes, titres de section. */
import type { ReactNode, Ref } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Engraving } from '../gravures/engraving';
import type { GravureName } from '../gravures/gravure-names';
import type { FramePoint } from '../gravures/place-in-frame';
import { PageTabs } from '../navigation/page-tabs';
import { useBottomSpace } from '../navigation/use-bottom-space';
import { useGoBack } from '../navigation/use-go-back';
import { useAppTheme } from '../theme/app-theme';
import type { Ground } from '../theme/day-palette';
import { SPACE } from '../theme/tokens';
import { AppText } from './app-text';
import { Fade } from './fade';
import { RoundButton } from './pills';
import { RisingBlocks } from './rise';
import { Screen } from './screen';

export { useGoBack };

/** Le voile dépasse la barre d'état, et se fond dans la page : aucun bord ne se voit. */
const VEIL = { heightRatio: 1.6, fullFrom: 0.6 } as const;

/** Marge de côté des écrans, en dp. */
export const PAGE_MARGIN = SPACE[4];

/** Pour qui suit le défilement d'une page, et la fait défiler. */
export type PageScroll = {
  readonly attach: (page: ScrollViewInstance | null) => void;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Le doigt de la personne, jamais un défilement demandé par l'app. */
  readonly onScrollBeginDrag: () => void;
};

/** Suivi du défilement, en ms : une place, pas un mouvement. */
const SCROLL_THROTTLE = 64;

export type ScrollPageProps = {
  /** `tabs` : la page est sous la barre d'onglets ; `alone` : elle est posée par-dessus les onglets, et porte la même
   * barre. */
  readonly bottom: 'tabs' | 'alone';
  /** Vrai : la page commence tout en haut de l'écran, sous l'heure, avec une gravure. */
  readonly isFullBleed?: boolean;
  /** En-tête qui reste en haut pendant que la page défile. */
  readonly header?: ReactNode;
  /** Barre posée au bas de l'écran, sous la page. */
  readonly footer?: ReactNode;
  readonly scrollRef?: Ref<ScrollViewInstance>;
  /** Donné, il prend la place de `scrollRef`. */
  readonly scroll?: PageScroll;
  readonly children: ReactNode;
};

/** Page qui défile, au fond du thème, avec ses marges du haut et du bas. */
export function ScrollPage(props: ScrollPageProps) {
  const { bottom, isFullBleed = false, header, footer, scrollRef, scroll, children } = props;
  const insets = useSafeAreaInsets();
  const { top } = insets;
  const { tabSpace } = useBottomSpace();
  const space = SPACE[7] + (bottom === 'tabs' ? tabSpace : 0);
  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: isFullBleed ? 0 : top }]}>
        {header}
        <ScrollView
          ref={scroll?.attach ?? scrollRef}
          onScroll={scroll?.onScroll}
          onScrollBeginDrag={scroll?.onScrollBeginDrag}
          scrollEventThrottle={scroll === undefined ? undefined : SCROLL_THROTTLE}
          style={styles.fill}
          contentContainerStyle={{ paddingBottom: space }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {bottom === 'tabs' ? <RisingBlocks>{children}</RisingBlocks> : children}
        </ScrollView>
        {/* La barre d'onglets tient déjà la marge du bas du téléphone. */}
        <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
          {footer}
        </SafeAreaInsetsContext.Provider>
        {bottom === 'alone' && <PageTabs />}
        {isFullBleed && <StatusBarVeil height={top} />}
      </View>
    </Screen>
  );
}

/** Voile du fond sous l'heure du téléphone : elle se lit sur une gravure comme sur le texte qui passe dessous. */
function StatusBarVeil({ height }: { readonly height: number }) {
  const { colors } = useAppTheme();
  return (
    <View pointerEvents="none" style={[styles.veil, { height: height * VEIL.heightRatio }]}>
      <Fade color={colors.background} to={VEIL.fullFrom} style={styles.upsideDown} />
    </View>
  );
}

type PageHeaderProps = {
  readonly title: string;
  readonly titleLanguage?: 'fr' | 'la';
  /** Boutons ronds, à droite. */
  readonly children?: ReactNode;
  readonly onBack?: () => void;
};

/** En-tête d'un écran secondaire : « Retour », le titre, et ses boutons. */
export function PageHeader({ title, titleLanguage = 'fr', children, onBack }: PageHeaderProps) {
  const goBack = useGoBack();
  return (
    <View style={styles.header}>
      <RoundButton icon="arrowLeft" label="Retour" onPress={onBack ?? goBack} />
      <AppText type="block" heading language={titleLanguage} style={styles.headerTitle}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

type CoverHeaderProps = {
  readonly title: string;
  readonly text?: string;
  readonly gravure: GravureName;
  readonly focus?: FramePoint;
  readonly ground: Ground;
};

const COVER_RATIO = 390 / 236;

/** En-tête d'une partie de l'app : sa gravure, et son nom sur un bandeau de couleur. Défile avec la page (`isFullBleed`). */
export function CoverHeader({ title, text, gravure, focus, ground }: CoverHeaderProps) {
  const goBack = useGoBack();
  const { top } = useSafeAreaInsets();
  const { name } = useAppTheme();
  const isChurch = name === 'church';
  return (
    <View style={isChurch && { paddingTop: top + SPACE[14] }}>
      <Engraving name={gravure} ink={ground.ink} ratio={COVER_RATIO} focus={focus} />
      <View style={[styles.cover, { backgroundColor: ground.ground }]}>
        <AppText type="day" heading style={{ color: ground.onGround }}>
          {title}
        </AppText>
        {text !== undefined && (
          <AppText type="ui" family="EBGaramond_400Regular" style={{ color: ground.onGround }}>
            {text}
          </AppText>
        )}
      </View>
      <View style={[styles.floating, { top: top + SPACE[2] }]}>
        <RoundButton icon="arrowLeft" label="Retour" isOnPicture onPress={goBack} />
      </View>
    </View>
  );
}

/** Grand titre d'un onglet. */
export function PageTitle({ children, side }: { readonly children: string; readonly side?: ReactNode }) {
  return (
    <View style={styles.pageTitle}>
      <AppText type="day" heading style={styles.headerTitle}>
        {children}
      </AppText>
      {side}
    </View>
  );
}

/** Titre d'une section dans une page. */
export function SectionTitle({ children }: { readonly children: string }) {
  return (
    <AppText type="block" heading style={styles.section}>
      {children}
    </AppText>
  );
}

/** Quelques mots dans une page : une explication, un état vide. */
export function PageText({
  children,
  isSoft = false,
}: {
  readonly children: string;
  readonly isSoft?: boolean;
}) {
  return (
    <AppText type="ui" family="EBGaramond_400Regular" tone={isSoft ? 'inkSoft' : 'ink'} style={styles.text}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  veil: { position: 'absolute', left: 0, right: 0, top: 0 },
  upsideDown: { transform: [{ scaleY: -1 }] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
    paddingHorizontal: SPACE[2],
    paddingVertical: SPACE[2],
  },
  headerTitle: { flexGrow: 1, flexShrink: 1 },
  cover: { paddingHorizontal: SPACE[5], paddingTop: SPACE[3], paddingBottom: SPACE[4], gap: SPACE[1] },
  floating: { position: 'absolute', left: SPACE[3] },
  pageTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[5],
    paddingTop: SPACE[5],
    paddingBottom: SPACE[3],
  },
  section: { paddingHorizontal: SPACE[5], paddingTop: SPACE[6], paddingBottom: SPACE[3] },
  text: { paddingHorizontal: SPACE[5] },
});
