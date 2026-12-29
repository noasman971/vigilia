/**
 * Ce qu'une touche dit au lecteur d'écran.
 *
 * Sur iPhone, React Native 0.88 ajoute lui-même « radio button », « checkbox », « checked », « expanded » ou « busy » : en
 * anglais, car son fichier français est vide. On lui demande donc ce qu'iOS sait dire seul, dans la langue du téléphone.
 * Pur.
 */
import type { AccessibilityRole, AccessibilityState, AccessibilityValue } from 'react-native';

export type ReaderProps = {
  readonly accessibilityRole?: AccessibilityRole | undefined;
  readonly accessibilityState?: AccessibilityState | undefined;
  readonly accessibilityValue?: AccessibilityValue | undefined;
};

/** iOS dit seul une touche et un bouton à bascule. Il ne dit rien du rôle « tab ». */
const IOS_ROLES: Partial<Record<AccessibilityRole, AccessibilityRole>> = {
  radio: 'button',
  tab: 'button',
  checkbox: 'switch',
};

/**
 * Rôle, état et valeur à donner à React Native.
 * @param system `Platform.OS`. Hors d'iOS, rien ne change : TalkBack a ses propres mots.
 */
export function toReaderProps(system: string, props: ReaderProps): ReaderProps {
  const { accessibilityRole: role, accessibilityState, accessibilityValue: value } = props;
  if (system !== 'ios' || accessibilityState === undefined) return props;
  const { busy: _busy, expanded, checked, ...state } = accessibilityState;
  const isChoice = role === 'radio';
  return {
    ...(role !== undefined && { accessibilityRole: IOS_ROLES[role] ?? role }),
    accessibilityState: {
      ...state,
      ...(checked !== undefined && (isChoice ? { selected: checked === true } : { checked })),
    },
    ...(expanded === undefined
      ? value !== undefined && { accessibilityValue: value }
      : { accessibilityValue: { ...value, text: expanded ? 'ouvert' : 'fermé' } }),
  };
}
