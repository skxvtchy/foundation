import { SFSymbol, SymbolView, SymbolViewProps } from 'expo-symbols';
import { ComponentRef, ReactNode, useRef } from 'react';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { GlassIconButton } from './GlassIconButton';
import { PressableScale } from './Motion';

export type ProfileTab = 'progress' | 'products' | 'gallery' | 'likes' | 'more';

/** Outline icons; `filled` is the iPhone one for the open tab (Android's icon font has outlines only, so there it just turns pink). */
const TABS: Record<ProfileTab, { label: string; icon: Exclude<SymbolViewProps['name'], string>; filled: SFSymbol }> = {
  progress: { label: 'Progress', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }, filled: 'chart.bar.fill' },
  products: { label: 'Products', icon: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' }, filled: 'bag.fill' },
  gallery: { label: 'Gallery', icon: { ios: 'square.grid.3x3', android: 'grid_on', web: 'grid_on' }, filled: 'square.grid.3x3.fill' },
  likes: { label: 'Likes', icon: { ios: 'heart', android: 'favorite', web: 'favorite' }, filled: 'heart.fill' },
  more: { label: 'More', icon: { ios: 'ellipsis.circle', android: 'menu', web: 'menu' }, filled: 'ellipsis.circle.fill' },
};

type Props = {
  title: string;
  onBack?: () => void;
  /** Round buttons on the right of the bar. */
  actions?: ReactNode;
  /** Who it is: picture, name, counts and buttons. */
  header: ReactNode;
  tabs: ProfileTab[];
  tab: ProfileTab;
  onTab: (tab: ProfileTab) => void;
  children: ReactNode;
};

/** The profile page, yours or anyone's: a fixed bar, who it is, then tabs that stick under the bar with the page below. */
export function ProfileLayout({ title, onBack, actions, header, tabs, tab, onTab, children }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const headerHeight = useRef(0);
  const offset = useRef(0);
  const pick = (t: ProfileTab) => {
    onTab(t);
    // Already past the header: start the new tab at its top, with the tabs still in place.
    if (offset.current > headerHeight.current) scroll.current?.scrollTo({ y: headerHeight.current, animated: false });
  };
  return (
    <>
      <View style={styles.bar}>
        <Text style={styles.barTitle} numberOfLines={1}>{title}</Text>
        {onBack && <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} raised onPress={onBack} accessibilityLabel="Back" />}
        <View style={styles.actions}>{actions}</View>
      </View>
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
      >
        <View onLayout={(e) => { headerHeight.current = e.nativeEvent.layout.height; }}>{header}</View>
        {/* Sticky headers lose their own style, so the row sits inside a plain view */}
        <View>
          <View style={styles.tabs} accessibilityRole="tablist">
            {tabs.map((t) => {
              const on = t === tab;
              return (
                <Pressable key={t} style={styles.tab} onPress={() => pick(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={TABS[t].label}>
                  <SymbolView name={on ? { ...TABS[t].icon, ios: TABS[t].filled } : TABS[t].icon} size={24} tintColor={on ? colors.rose : colors.muted} fallback={null} />
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>{TABS[t].label}</Text>
                  {on && <View style={styles.underline} />}
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.page}>{children}</View>
      </ScrollView>
    </>
  );
}

export function OutlineButton({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <PressableScale style={[styles.button, style]} scaleTo={0.98} onPress={onPress} accessibilityRole="button">
      <Text style={styles.buttonText}>{label}</Text>
    </PressableScale>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16, paddingVertical: 6 },
  barTitle: { position: 'absolute', left: 116, right: 116, textAlign: 'center', fontSize: 17, fontWeight: '600', color: colors.ink },
  actions: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  content: { flexGrow: 1 },

  button: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.control, backgroundColor: colors.card },
  buttonText: { fontSize: 15, fontWeight: '600', color: colors.ink },

  tabs: {
    flexDirection: 'row', paddingHorizontal: 16, backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.control,
  },
  tab: { flex: 1, alignItems: 'center', gap: 5, paddingTop: 12, paddingBottom: 9 },
  tabText: { fontSize: 13, fontWeight: '500', color: colors.muted },
  tabTextOn: { fontWeight: '600', color: colors.rose },
  underline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: colors.rose },
  page: { flexGrow: 1, backgroundColor: colors.bg, paddingTop: 12, paddingBottom: 48 },
}));
