import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Block } from '../../ui/block';

/** Largeur d'une ligne de réglage sur tablette, en lettres (`em`) du texte de l'interface. */
const LINE_WIDTH_EM = 34;

type SettingsBlockProps = { readonly title: string; readonly children: ReactNode };

/** Un groupe de réglages : son titre, puis ses lignes, séparées par un filet. */
export function SettingsBlock({ title, children }: SettingsBlockProps) {
  const { colors, shape } = useAppTheme();
  const padding = shape.isTablet ? styles.tablet : styles.phone;
  const maxWidth = LINE_WIDTH_EM * TYPE.ui.size * shape.fontScale;
  return (
    <Block tone="block" style={padding}>
      <AppText type="block" heading style={styles.title}>
        {title}
      </AppText>
      {Children.toArray(children).map((line, index) => (
        <View
          key={index}
          style={[styles.line, { maxWidth }, index > 0 && [styles.ruled, { borderColor: colors.hairline }]]}
        >
          {line}
        </View>
      ))}
    </Block>
  );
}

const styles = StyleSheet.create({
  phone: { paddingTop: SPACE[5], paddingBottom: SPACE[4] },
  tablet: { paddingVertical: SPACE[8] },
  title: { marginBottom: SPACE[3] },
  line: { paddingVertical: SPACE[2] },
  ruled: { borderTopWidth: STROKE.hair },
});
