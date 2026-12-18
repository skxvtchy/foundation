import { ScrollView } from 'react-native';
import { MoreList } from '../../components/MoreMenu';
import { Screen } from '../../components/Screen';

/** Web fallback for the More button: on iOS and Android it opens a menu instead of this screen. */
export default function MoreRoute() {
  return (
    <Screen tab>
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <MoreList />
      </ScrollView>
    </Screen>
  );
}
