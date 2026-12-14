import { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme';

const ALL: Edge[] = ['top', 'bottom', 'left', 'right'];
// Tab screens run under the floating native tab bar; their scroll views
// use contentInsetAdjustmentBehavior="automatic" so iOS insets the content.
const TAB: Edge[] = ['top', 'left', 'right'];

/** Safe-area wrapper for a route. Pass `tab` for screens inside the native tabs, `bg` to override the background. */
export function Screen({ children, tab, bg }: { children: ReactNode; tab?: boolean; bg?: string }) {
  return (
    <SafeAreaView style={[styles.root, bg ? { backgroundColor: bg } : null]} edges={tab ? TAB : ALL}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
