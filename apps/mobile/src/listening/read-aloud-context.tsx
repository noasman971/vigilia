/** Phrase lue, pour les textes d'une page. Deux contextes : un long chapitre ne se refait pas à chaque phrase. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { View, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';
import type { Sentence } from '../books/sentences';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS } from '../theme/tokens';
import { findReadSentence } from './spoken-text';

type PageGuide = {
  /** Amène cette hauteur de l'écran sous les yeux, si la personne n'a pas fait défiler la page. */
  readonly follow: (y: number) => void;
  /** Change à chaque commande : la page revient à la phrase lue. */
  readonly commands: number;
};

const ReadKeyContext = createContext<string | null>(null);
const PageGuideContext = createContext<PageGuide>({ follow: () => undefined, commands: 0 });

type PageGuideProviderProps = PageGuide & { readonly children: ReactNode };

/** Page qui suit la voix, et dit elle-même à chaque texte s'il est lu. */
export function PageGuideProvider({ follow, commands, children }: PageGuideProviderProps) {
  const guide = useMemo(() => ({ follow, commands }), [follow, commands]);
  return <PageGuideContext.Provider value={guide}>{children}</PageGuideContext.Provider>;
}

type ReadAloudProviderProps = PageGuideProviderProps & { readonly readKey: string | null };

export function ReadAloudProvider({ readKey, follow, commands, children }: ReadAloudProviderProps) {
  return (
    <PageGuideProvider {...{ follow, commands }}>
      <ReadKeyContext.Provider value={readKey}>{children}</ReadKeyContext.Provider>
    </PageGuideProvider>
  );
}

/** Clé de la phrase lue ; `null` hors d'une écoute. */
export const useReadKey = (): string | null => useContext(ReadKeyContext);

/**
 * Fait suivre la page.
 * @param part Où commence la phrase lue, en part de la hauteur de cette vue ; `null` : elle n'est pas ici.
 * @returns À poser sur la vue.
 */
export function useFollowedView(part: number | null): RefObject<HostInstance | null> {
  const { follow, commands } = useContext(PageGuideContext);
  const view = useRef<HostInstance>(null);
  useEffect(() => {
    if (part === null) return;
    view.current?.measureInWindow((_x, y, _width, height) => follow(y + part * height));
  }, [part, follow, commands]);
  return view;
}

type ReadParagraphProps = {
  /** Nom de ce texte dans sa page (`listRunUnits`). */
  readonly place: string;
  readonly length: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: (sentence: Sentence | null) => ReactNode;
};

/** Paragraphe dont la phrase lue se marque ; hors d'une écoute, il ne change pas. */
export function ReadParagraph({ place, length, style, children }: ReadParagraphProps) {
  const sentence = findReadSentence(useReadKey(), place);
  const view = useFollowedView(sentence === null ? null : sentence.start / Math.max(1, length));
  return (
    // Repeint à sa place, un texte se coupe à sa boîte : une vue neuve à chaque phrase (voir `AppText`).
    <View key={sentence?.start ?? 'silent'} ref={view} style={style}>
      {children(sentence)}
    </View>
  );
}

type VerseTop = readonly [verse: number, top: number];

/**
 * La même, pour un bloc de versets : le téléphone dit où chacun commence, une fois ses lignes posées.
 * @param part Où il commence à peu près, en part du bloc, tant que le téléphone ne l'a pas dit.
 */
export function useFollowedVerse(verse: number | null, part: number) {
  const { follow, commands } = useContext(PageGuideContext);
  const view = useRef<HostInstance>(null);
  const tops = useRef<readonly VerseTop[]>([]);
  const noteTops = useCallback((measured: readonly VerseTop[]) => void (tops.current = measured), []);
  useEffect(() => {
    if (verse === null) return;
    const top = tops.current.find(([number]) => number === verse)?.[1];
    view.current?.measureInWindow((_x, y, _width, height) => follow(y + (top ?? part * height)));
  }, [verse, part, follow, commands]);
  return { view, noteTops };
}

type ReadBlockProps = {
  /** Clé de ce bloc : il se lit d'une traite. */
  readonly place: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/** Bloc marqué tout entier quand la voix le lit. */
export function ReadBlock({ place, style, children }: ReadBlockProps) {
  const { colors } = useAppTheme();
  const isRead = useReadKey() === place;
  const view = useFollowedView(isRead ? 0 : null);
  const mark = isRead && { backgroundColor: colors.selected, borderRadius: RADIUS.small };
  return (
    <View ref={view} style={[style, mark]}>
      {children}
    </View>
  );
}
