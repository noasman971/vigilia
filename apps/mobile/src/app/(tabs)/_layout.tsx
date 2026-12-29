import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { TabRim } from '../../navigation/tab-rim';
import { HIDDEN_TABS, TABS } from '../../navigation/tabs';

/**
 * Cinq onglets, l'office et les prières sans case, et notre barre par-dessus la page. La liste cachée ne sert qu'à déclarer les routes :
 * `expo-router/ui` les lit dans cet ordre et sous ces noms, `TabRim` les montre à sa façon.
 */
export default function TabsLayout() {
  return (
    <Tabs options={{ backBehavior: 'history' }}>
      <TabSlot />
      <TabList style={styles.declaration}>
        {[...TABS, ...HIDDEN_TABS].map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.path} />
        ))}
      </TabList>
      <TabRim />
    </Tabs>
  );
}

const styles = StyleSheet.create({ declaration: { display: 'none' } });
