import type { TextSource } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { useContentState, type OpenContent } from '../content/content-context';
import { SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText, TextSpan } from '../ui/app-text';
import { BottomSheet } from '../ui/bottom-sheet';
import { ReportError } from './report-error';
import {
  describeEdition,
  describeProvenance,
  describeReviews,
  describeTextVersion,
  readContentFacts,
  type SourceSheetData,
} from './text-provenance';

export type SourceSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Passages de la base lus pour ce texte, dans l'ordre, tels que le moteur les rend. */
  readonly sources: readonly TextSource[];
  /** Nom français du texte : « Introït ». Le titre devient « Source : Introït ». */
  readonly title?: string;
};

/** Feuille « Source » : d'où vient un texte, sous quelle licence, et qui l'a relu. */
export function SourceSheet({ visible, onClose, sources, title }: SourceSheetProps) {
  const { state } = useContentState();
  const heading = title === undefined ? 'D’où vient ce texte' : `Source : ${title}`;
  return (
    <BottomSheet visible={visible} title={heading} variant="tall" onClose={onClose}>
      {state.status === 'ready' ? (
        <SourceDetails content={state.content} sources={sources} />
      ) : (
        <AppText type="ui">
          Les textes ne sont pas encore installés : leur source ne peut pas être lue.
        </AppText>
      )}
    </BottomSheet>
  );
}

type SourceDetailsProps = { readonly content: OpenContent; readonly sources: readonly TextSource[] };

function SourceDetails({ content, sources }: SourceDetailsProps) {
  const facts = readContentFacts(content.rows);
  const provenance = describeProvenance(content.rows, facts, sources);
  return (
    <View style={styles.paragraphs}>
      {provenance.sources.map((source) => (
        <LatinSource key={source.id} source={source} />
      ))}
      <Passages passages={provenance.passages} />
      {describeReviews(provenance).map((line) => (
        <AppText key={line} type="ui">
          {line}
        </AppText>
      ))}
      {!facts.hasFrench && <AppText type="ui">Traduction : à venir.</AppText>}
      <AppText type="small" tone="inkSoft" numerals="oldstyle">
        {describeTextVersion(facts)}
      </AppText>
      <ReportError />
    </View>
  );
}

/** Nom, licence et édition d'une source. */
export function LatinSource({ source }: { readonly source: SourceSheetData }) {
  return (
    <View style={styles.paragraphs}>
      <AppText type="ui">
        {'Texte latin : '}
        <TextSpan family={FONT.textSemiBold}>{source.shortName}</TextSpan>
        {`, licence ${source.shortLicense}.`}
      </AppText>
      <AppText type="ui">{describeEdition(source)}</AppText>
    </View>
  );
}

function Passages({ passages }: { readonly passages: readonly string[] }) {
  if (passages.length === 0) return <AppText type="ui">Passage : source non notée.</AppText>;
  return (
    <View style={styles.passages}>
      <AppText type="ui">{passages.length > 1 ? 'Passages :' : 'Passage :'}</AppText>
      {passages.map((passage) => (
        <AppText key={passage} type="small" tone="inkSoft" language="la">
          {passage}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  paragraphs: { gap: SPACE[3] },
  passages: { gap: SPACE[1] },
});
