import { StyleSheet, View } from 'react-native';
import { useBookLibrary, useLibrary } from '../../library/library-context';
import { LatinSource } from '../../sheets/source-sheet';
import { describeTextVersion, type ContentFacts } from '../../sheets/text-provenance';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { DIVINUM_OFFICIUM_NOTICE, FONT_CREDITS, listFontNames } from './about';
import { readLibraryCredits } from './library-credits';
import { FONT_LICENSE_TEXT, FONT_LICENSE_TITLE } from './font-license';

/** Feuille « Sources et licences » : textes d'après la base, puis polices, dessins et code. */
export function Credits({ facts }: { readonly facts: ContentFacts }) {
  const libraries = [useLibrary(), useBookLibrary()];
  return (
    <View style={styles.sections}>
      <View style={styles.lines}>
        {facts.sources.map((source) => (
          <View key={source.id} style={styles.lines}>
            <LatinSource source={source} />
            <Detail>{source.url}</Detail>
          </View>
        ))}
        <Detail>{describeTextVersion(facts)}</Detail>
      </View>
      {libraries.flatMap(readLibraryCredits).map(({ id, name, lines, url }) => (
        <View key={id} style={styles.lines}>
          <AppText type="ui">{name}</AppText>
          {lines.map((line) => (
            <Detail key={line}>{line}</Detail>
          ))}
          {url !== '' && <Detail>{url}</Detail>}
        </View>
      ))}
      <View style={styles.lines}>
        <AppText type="ui">{`Polices : ${listFontNames()}, licence OFL 1.1.`}</AppText>
        {FONT_CREDITS.map((credit) => (
          <Detail key={credit.name}>{`${credit.copyright} (${credit.url})`}</Detail>
        ))}
        <AppText type="ui">
          {'Le signe '}
          <TextSpan family={FONT.signs}>✠</TextSpan>
          {' et les icônes sont dessinés pour Vigilia.'}
        </AppText>
        <AppText type="ui">
          Gravures anciennes, du domaine public ou sous CC0. Leurs sujets, leurs auteurs et leurs sources sont
          listés avec le code source.
        </AppText>
      </View>
      <View style={styles.lines}>
        <AppText type="ui">
          Code de Vigilia : licence MPL-2.0. Une partie du calcul des jours et de la messe vient de Divinum
          Officium, sous licence MIT. Les autres composants et leurs licences sont listés avec le code source.
        </AppText>
      </View>
      <LicenseText title="Licence MIT de Divinum Officium, en anglais" paragraphs={DIVINUM_OFFICIUM_NOTICE} />
      <LicenseText
        title="Licence OFL des polices, en anglais"
        paragraphs={[FONT_LICENSE_TITLE, ...FONT_LICENSE_TEXT]}
      />
    </View>
  );
}

type LicenseTextProps = { readonly title: string; readonly paragraphs: readonly string[] };

/** Texte entier d'une licence, tel quel. */
function LicenseText({ title, paragraphs }: LicenseTextProps) {
  return (
    <View style={styles.lines}>
      <AppText type="ui" heading>
        {title}
      </AppText>
      {paragraphs.map((paragraph) => (
        <Detail key={paragraph}>{paragraph}</Detail>
      ))}
    </View>
  );
}

/** Ligne discrète : adresse, avis, version. */
function Detail({ children }: { readonly children: string }) {
  return (
    <AppText type="small" tone="inkSoft">
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({ sections: { gap: SPACE[6] }, lines: { gap: SPACE[2] } });
