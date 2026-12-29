import { View } from 'react-native';
import type { CompanionMystery } from '../../companion/texts';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { Icon } from '../../ui/icon';
import { Row } from '../../ui/rows';
import { Meditation } from './mystery-page';

type DecadeMeditationProps = {
  readonly mystery: CompanionMystery;
  readonly width: number;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

/** Sous chaque prière de la dizaine : la méditation de son mystère, repliée. Ouverte, elle le reste d'un grain à l'autre. */
export function DecadeMeditation({ mystery, width, isOpen, onToggle }: DecadeMeditationProps) {
  const { colors } = useAppTheme();
  return (
    <View style={{ paddingTop: SPACE[5] }}>
      <Row
        title="Méditer ce mystère"
        accessibilityLabel={`Méditer ce mystère. ${isOpen ? 'Replier' : 'Lire la méditation'}`}
        after={<Icon name={isOpen ? 'up' : 'down'} size={20} color={colors.inkSoft} />}
        onPress={onToggle}
      />
      {isOpen && <Meditation mystery={mystery} width={width} />}
    </View>
  );
}
