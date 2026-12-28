import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Coverage, Concern, Profile, Skill, SkinType, Tier, TIER_LABEL } from '../data/products';
import { Undertone } from '../data/undertone';
import { Avatar } from '../components/Avatar';
import { openLegal } from '../legal';
import { useSocial } from '../SocialContext';
import { useSubscription } from '../SubscriptionContext';
import { GlassIconButton } from '../components/GlassIconButton';
import { createStyles, useTheme } from '../theme';
import { CONCERN_LABEL, SKIN_LABEL } from './ProductsScreen';

type Props = {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onClose: () => void;
  onFindUndertone: () => void;
  onManageSubscription?: () => void;
  onGetPremium?: () => void;
  onSignOut: () => void;
  onDeleteAccount?: () => void;
  onDeactivateAccount?: () => void;
  onReportProblem: () => void;
  onSuggest: () => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Edit your account and skin details in place, without going back through onboarding. */
export function SettingsScreen({
  profile, onChange, onClose, onFindUndertone, onManageSubscription, onGetPremium, onSignOut, onDeleteAccount, onDeactivateAccount, onReportProblem, onSuggest,
}: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { me, setPublic } = useSocial();
  const { devPremium, setDevPremium } = useSubscription();
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => onChange({ ...profile, [key]: value });
  const toggleConcern = (c: Concern) =>
    set('concerns', profile.concerns.includes(c) ? profile.concerns.filter((x) => x !== c) : [...profile.concerns, c]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <GlassIconButton icon={{ ios: 'xmark', android: 'close', web: 'close' }} size={40} onPress={onClose} accessibilityLabel="Close" />
      </View>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Who you are, at a glance */}
        <View style={styles.me}>
          <Avatar uri={profile.avatarUri ?? me?.avatar_url ?? undefined} name={me?.display_name || profile.firstName || profile.email} color={me?.avatar_color} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={styles.meName} numberOfLines={1}>{me?.display_name || profile.firstName || 'You'}</Text>
            <Text style={styles.meEmail} numberOfLines={1}>{me?.username ? `@${me.username} · ` : ''}{profile.email}</Text>
          </View>
        </View>

        <Group title="Account">
          <Row icon="envelope.fill" label="Email" value={profile.email} />
          {me && (
            <Row
              icon={me.is_public ? 'globe' : 'lock.fill'}
              label="Public account"
              sub={
                me.under_review
                  ? 'Under review after a report: private until we’ve checked it'
                  : me.is_public
                    ? 'Anyone can find and follow you'
                    : 'Hidden from search; only followers see you'
              }
            >
              <Switch
                disabled={!!me.under_review}
                value={me.is_public}
                onValueChange={(v) => setPublic(v).catch((e: Error) => Alert.alert('Something went wrong', e.message))}
                trackColor={{ true: colors.ink, false: colors.fill }}
              />
            </Row>
          )}
        </Group>

        <Group title="Your skin" footer="Your Kit picks and try-on shades update as soon as you change these.">
          <Choice<SkinType>
            label="Skin type"
            options={['oily', 'dry', 'combo', 'normal']}
            value={profile.skinType}
            text={(v) => (v === 'combo' ? 'Combo' : SKIN_LABEL[v].replace(' skin', ''))}
            onPick={(v) => set('skinType', v)}
          />
          <Choice<Undertone>
            label="Undertone"
            options={['cool', 'neutral', 'warm']}
            value={profile.undertone}
            text={cap}
            onPick={(v) => set('undertone', v)}
            extra={<LinkBtn label="Not sure? Take the undertone test" onPress={onFindUndertone} />}
          />
          <Choice<Coverage>
            label="Coverage"
            options={['light', 'medium', 'full']}
            value={profile.coverage}
            text={cap}
            onPick={(v) => set('coverage', v)}
          />
          <Choice<Tier>
            label="Budget"
            options={[1, 2, 3]}
            value={profile.budget}
            text={(v) => TIER_LABEL[v]}
            onPick={(v) => set('budget', v)}
          />
          <Choice<Skill>
            label="Experience"
            options={['new', 'some', 'confident']}
            value={profile.skill}
            text={(v) => ({ new: 'Beginner', some: 'Some', confident: 'Confident' })[v]}
            onPick={(v) => set('skill', v)}
          />
          <View style={styles.choice}>
            <Text style={styles.choiceLabel}>Concerns</Text>
            <View style={styles.pills}>
              {(Object.keys(CONCERN_LABEL) as Concern[]).map((c) => {
                const on = profile.concerns.includes(c);
                return (
                  <Pressable key={c} onPress={() => toggleConcern(c)} style={[styles.pill, on && styles.pillOn]} accessibilityState={{ selected: on }}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{CONCERN_LABEL[c]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Group>

        {setDevPremium && (
          <Group title="Developer" footer="Only in development builds. Unlocks premium on this phone without a purchase.">
            <Row icon="hammer" label="Preview as Premium" sub="See the plan and other premium features">
              <Switch value={devPremium} onValueChange={setDevPremium} trackColor={{ true: colors.ink, false: colors.fill }} />
            </Row>
          </Group>
        )}

        <Group title="Help us improve" footer="Goes straight to the Baddies team. We read every message.">
          <Row icon="exclamationmark.bubble.fill" label="Report a problem" sub="Something broken or not working right" onPress={onReportProblem} />
          <Row icon="lightbulb.fill" label="Suggest a feature" sub="Ideas to make Baddies better" onPress={onSuggest} />
        </Group>

        {(onGetPremium || onManageSubscription) && (
          <Group title="Subscription">
            {onGetPremium && <Row icon="crown.fill" label="Get Premium" sub="AI try-on, step-by-step guides and your 8-week plan" onPress={onGetPremium} />}
            {onManageSubscription && <Row icon="creditcard.fill" label="Manage subscription" sub="Change plan or cancel" onPress={onManageSubscription} />}
          </Group>
        )}

        <Group title="About">
          <Row icon="doc.text.fill" label="Terms of Use" onPress={() => openLegal('terms')} />
          <Row icon="hand.raised.fill" label="Privacy Policy" onPress={() => openLegal('privacy')} />
        </Group>

        <View style={[styles.group, { marginTop: 26 }]}>
          <Pressable style={({ pressed }) => [styles.signOut, pressed && styles.pressed]} onPress={onSignOut} accessibilityRole="button">
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>
        {(onDeactivateAccount || onDeleteAccount) && (
          <Group title="Account" footer="Deleting removes your profile, posts, photos, ratings and journal for good. It doesn’t cancel an App Store subscription.">
            {onDeactivateAccount && (
              <Row icon="pause.circle" label="Deactivate account" sub="Hide your profile until you sign back in" onPress={onDeactivateAccount} />
            )}
            {onDeleteAccount && (
              <Pressable onPress={onDeleteAccount} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button">
                <View style={[styles.rowIcon, styles.dangerIcon]}>
                  <SymbolView name="trash" size={17} tintColor={colors.bad} />
                </View>
                <Text style={[styles.rowLabel, styles.dangerText, { flex: 1 }]}>Delete your account</Text>
                <SymbolView name="chevron.right" size={13} weight="semibold" tintColor={colors.tertiary} />
              </Pressable>
            )}
          </Group>
        )}
      </ScrollView>
    </View>
  );
}

function Group({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.groupWrap}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.group}>
        {/* Pulls the last row's divider under the clipped edge. */}
        <View style={{ marginBottom: -StyleSheet.hairlineWidth }}>{children}</View>
      </View>
      {footer && <Text style={styles.groupFooter}>{footer}</Text>}
    </View>
  );
}

function Row({
  icon, label, sub, value, onPress, children,
}: { icon: string; label: string; sub?: string; value?: string; onPress?: () => void; children?: ReactNode }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed]}>
      <View style={styles.rowIcon}>
        <SymbolView name={icon.replace('.fill', '') as never} size={18} tintColor={colors.ink} fallback={<Text style={{ color: colors.ink }}>•</Text>} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {value && <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>}
      {children}
      {onPress && <SymbolView name="chevron.right" size={13} weight="semibold" tintColor={colors.tertiary} />}
    </Pressable>
  );
}

function Choice<T extends string | number>({
  label, options, value, text, onPick, extra,
}: { label: string; options: T[]; value: T; text: (v: T) => string; onPick: (v: T) => void; extra?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.choice}>
      <Text style={styles.choiceLabel}>{label}</Text>
      <View style={styles.segment}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable key={String(o)} onPress={() => onPick(o)} style={[styles.seg, on && styles.segOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1}>{text(o)}</Text>
            </Pressable>
          );
        })}
      </View>
      {extra}
    </View>
  );
}

function LinkBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={6} style={{ marginTop: 8 }} accessibilityRole="link">
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  title: { fontSize: 30, fontWeight: '600', color: colors.ink, letterSpacing: -0.6 },
  body: { paddingHorizontal: 20, paddingBottom: 56 },
  me: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 22, borderCurve: 'continuous',
    padding: 16, marginTop: 14, borderWidth: 1, borderColor: colors.line,
  },
  meName: { fontSize: 18, fontWeight: '600', color: colors.ink },
  meEmail: { fontSize: 13, color: colors.muted, marginTop: 2 },
  groupWrap: { marginTop: 26 },
  groupTitle: { fontSize: 15, color: colors.ink, fontWeight: '600', marginLeft: 4, marginBottom: 10 },
  groupFooter: { fontSize: 12, color: colors.muted, marginHorizontal: 4, marginTop: 8, lineHeight: 17 },
  group: {
    backgroundColor: colors.card, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 1, borderColor: colors.line,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14, minHeight: 58,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  pressed: { backgroundColor: colors.fill },
  rowIcon: { width: 22, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 16 },
  rowValue: { fontSize: 15, color: colors.muted, maxWidth: '55%' },
  choice: { paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  choiceLabel: { fontSize: 14, color: colors.ink, marginBottom: 10 },
  segment: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3 },
  seg: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.ink },
  segText: { fontSize: 13, color: colors.muted },
  segTextOn: { color: '#fff', fontWeight: '600' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderRadius: 999, backgroundColor: colors.fill, paddingHorizontal: 14, paddingVertical: 8 },
  pillOn: { backgroundColor: colors.ink },
  pillText: { fontSize: 13, color: colors.ink },
  pillTextOn: { color: '#fff', fontWeight: '600' },
  link: { color: colors.rose, fontSize: 14 },
  signOut: { paddingVertical: 17, alignItems: 'center' },
  signOutText: { color: colors.bad, fontSize: 16, fontWeight: '500' },
  dangerIcon: { backgroundColor: colors.badSoft },
  dangerText: { color: colors.bad },
}));
