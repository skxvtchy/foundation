import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { ComponentRef, ReactNode, useRef } from 'react';
import { Pressable, ScrollView, Share, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { Avatar } from './Avatar';
import { GlassIconButton } from './GlassIconButton';
import { FadeIn, PressableScale } from './Motion';

export type ProfileTab = 'progress' | 'activities' | 'gallery' | 'more';

const TABS: Record<ProfileTab, { label: string; icon: SymbolViewProps['name'] }> = {
  progress: { label: 'Progress', icon: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' } },
  activities: { label: 'Activities', icon: { ios: 'waveform.path.ecg', android: 'timeline', web: 'timeline' } },
  gallery: { label: 'Gallery', icon: { ios: 'square.grid.3x3', android: 'grid_on', web: 'grid_on' } },
  more: { label: 'More', icon: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' } },
};

type Props = {
  title: string;
  onBack?: () => void;
  /** Round buttons on the right of the bar. */
  actions?: ReactNode;
  /** Who it is: ProfileHeader, counts and buttons. */
  header: ReactNode;
  tabs: ProfileTab[];
  tab: ProfileTab;
  onTab: (tab: ProfileTab) => void;
  children: ReactNode;
};

/** The profile page, yours or anyone's: a fixed bar, who it is, then tabs that stick under the bar over a grey page of white cards. */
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
        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => {
            const on = t === tab;
            return (
              <Pressable key={t} style={styles.tab} onPress={() => pick(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={TABS[t].label}>
                <SymbolView name={TABS[t].icon} size={24} tintColor={on ? colors.ink : colors.muted} fallback={null} />
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{TABS[t].label}</Text>
                {on && <View style={styles.underline} />}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.page}>{children}</View>
      </ScrollView>
    </>
  );
}

/** Picture, name and how many activities. */
export function ProfileHeader({ uri, name, color, username, activities, bio, isPrivate, onAvatar }: {
  uri?: string | null; name: string; color?: string; username: string; activities?: string; bio?: string | null; isPrivate?: boolean; onAvatar?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <>
      <FadeIn style={styles.who}>
        <Pressable onPress={onAvatar} disabled={!onAvatar} accessibilityRole={onAvatar ? 'button' : 'image'} accessibilityLabel={onAvatar ? 'Edit profile picture' : `${name}’s picture`}>
          <Avatar uri={uri} name={name} color={color} size={68} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            {isPrivate && <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={15} tintColor={colors.muted} fallback={null} />}
          </View>
          <Text style={styles.sub} numberOfLines={1}>{activities ? `@${username} · ${activities}` : `@${username}`}</Text>
        </View>
      </FadeIn>
      {!!bio && <Text style={styles.bio}>{bio}</Text>}
    </>
  );
}

/** The two equal buttons under the header. */
export function ProfileButtons({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.buttons}>{children}</View>;
}

export function OutlineButton({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <PressableScale style={[styles.button, style]} scaleTo={0.98} onPress={onPress} accessibilityRole="button">
      <Text style={styles.buttonText}>{label}</Text>
    </PressableScale>
  );
}

export const shareProfile = (username: string, mine: boolean) => {
  Share.share({ message: mine ? `Follow me on Baddies: @${username}` : `Check out @${username} on Baddies` }).catch(() => {});
};

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16, paddingVertical: 6 },
  barTitle: { position: 'absolute', left: 116, right: 116, textAlign: 'center', fontSize: 17, fontWeight: '600', color: colors.ink },
  actions: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  content: { flexGrow: 1 },

  who: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, marginTop: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 22, fontWeight: '700', letterSpacing: -0.4, color: colors.ink },
  sub: { fontSize: 15, color: colors.muted, marginTop: 3 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: 16, marginTop: 14 },
  buttons: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 18, marginBottom: 8 },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.control, backgroundColor: colors.card },
  buttonText: { fontSize: 15, fontWeight: '600', color: colors.ink },

  tabs: {
    flexDirection: 'row', paddingHorizontal: 16, backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.control,
  },
  tab: { flex: 1, alignItems: 'center', gap: 5, paddingTop: 12, paddingBottom: 9 },
  tabText: { fontSize: 13, fontWeight: '500', color: colors.muted },
  tabTextOn: { fontWeight: '600', color: colors.ink },
  underline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: colors.rose },
  page: { flexGrow: 1, backgroundColor: colors.fill, paddingTop: 12, paddingBottom: 48 },
}));
