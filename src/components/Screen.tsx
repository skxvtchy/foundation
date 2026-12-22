import { ReactNode } from 'react';
import { Platform } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { createStyles } from '../theme';

const ALL: Edge[] = ['top', 'bottom', 'left', 'right'];
// Tab screens run under the floating native tab bar; their scroll views
// use contentInsetAdjustmentBehavior="automatic" so iOS insets the content.
const TAB: Edge[] = ['top', 'left', 'right'];
// A full-page scroll view on iOS insets itself (contentInsetAdjustmentBehavior), so it can run under the
// status bar and home indicator instead of being clipped at hard edges.
const SCROLLS: Edge[] = Platform.OS === 'ios' ? ['left', 'right'] : TAB;

/**
 * Safe-area wrapper for a route. Pass `tab` for screens inside the native tabs, `bg` to override the background,
 * `scrolls` for a full-page scroll view that should run under the home indicator instead of stopping above it, `bar` for the same with a fixed bar above the scroll view.
 */
export function Screen({ children, tab, bg, scrolls, bar }: { children: ReactNode; tab?: boolean; bg?: string; scrolls?: boolean; bar?: boolean }) {
  const styles = useStyles();
  return (
    <SafeAreaView style={[styles.root, bg ? { backgroundColor: bg } : null, tab && webTabBar]} edges={scrolls ? SCROLLS : tab || bar ? TAB : ALL}>
      {children}
    </SafeAreaView>
  );
}

// On the web the tab bar floats over the bottom of the page instead of being inset by iOS.
const webTabBar = Platform.OS === 'web' ? { paddingBottom: 80 } : null;

const useStyles = createStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
}));
