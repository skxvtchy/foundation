import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Coverage, Concern, Profile, Skill, SkinType, Tier, TIER_LABEL } from '../data/products';
import { Undertone } from '../data/undertone';
import { openLegal } from '../legal';
import { useSocial } from '../SocialContext';
import { AppearancePreference, createStyles, useTheme } from '../theme';
import { CONCERN_LABEL, SKIN_LABEL } from './ProductsScreen';

type Props = {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onClose: () => void;
  onFindUndertone: () => void;
  onManageSubscription?: () => void;
  onSignOut: () => void;
  onDeleteAccount?: () => void;
  onDeactivateAccount?: () => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Edit your account and skin details in place, without going back through onboarding. */
export function SettingsScreen({
  profile, onChange, onClose, onFindUndertone, onManageSubscription, onSignOut, onDeleteAccount, onDeactivateAccount,
}: Props) {
  const { colors, preference, setPreference } = useTheme();
  const styles = useStyles();
  const { me, setPublic } = useSocial();
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => onChange({ ...profile, [key]: value });
  const toggleConcern = (c: Concern) =>
    set('concerns', profile.concerns.includes(c) ? profile.concerns.filter((x) => x !== c) : [...profile.concerns, c]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <View style={styles.side} />
        <Text style={styles.title}>Settings</Text>
        <Pressable style={styles.side} onPress={onClose} hitSlop={8} accessibilityRole="button">
          <Text style={styles.done}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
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
                trackColor={{ true: colors.rose }}
              />
            </Row>
          )}
        </Group>

        <Group title="Appearance" footer="System follows your phone’s light or dark setting.">
          <Choice<AppearancePreference>
            label="Theme"
            options={['system', 'light', 'dark']}
            value={preference}
            text={(v) => ({ system: 'System', light: 'Light', dark: 'Dark' })[v]}
            onPick={setPreference}
          />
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

        <Group title="Privacy">
          <Row icon="sparkles" label="AI try-on photos" sub="Send your photos to Higgsfield to generate looks">
            <Switch
              value={!!profile.aiPhotoConsent}
              onValueChange={(v) => set('aiPhotoConsent', v)}
              trackColor={{ true: colors.rose }}
            />
          </Row>
        </Group>

        <Group title="About">
          {onManageSubscription && <Row icon="creditcard.fill" label="Manage subscription" onPress={onManageSubscription} />}
          <Row icon="doc.text.fill" label="Terms of Use" onPress={() => openLegal('terms')} />
          <Row icon="hand.raised.fill" label="Privacy Policy" onPress={() => openLegal('privacy')} />
        </Group>

        <View style={styles.group}>
          <Pressable style={({ pressed }) => [styles.signOut, pressed && styles.pressed]} onPress={onSignOut} accessibilityRole="button">
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>
        {onDeactivateAccount && (
          <Pressable onPress={onDeactivateAccount} hitSlop={8} style={styles.delete} accessibilityRole="button">
            <Text style={styles.deactivateText}>Deactivate Account</Text>
          </Pressable>
        )}
        {onDeleteAccount && (
          <Pressable onPress={onDeleteAccount} hitSlop={8} style={styles.delete} accessibilityRole="button">
            <Text style={styles.deleteText}>Delete Account</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function Group({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.groupWrap}>
      <Text style={styles.groupTitle}>{title.toUpperCase()}</Text>
      <View style={styles.group}>{children}</View>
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
        <SymbolView name={icon as never} size={15} tintColor="#fff" fallback={<Text style={{ color: '#fff' }}>•</Text>} />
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
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  side: { width: 60 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  done: { textAlign: 'right', color: colors.rose, fontSize: 17, fontWeight: '700' },
  body: { paddingHorizontal: 16, paddingBottom: 48 },
  groupWrap: { marginTop: 18 },
  groupTitle: { fontSize: 12, color: colors.muted, fontWeight: '600', marginLeft: 16, marginBottom: 6, letterSpacing: 0.3 },
  groupFooter: { fontSize: 12, color: colors.muted, marginHorizontal: 16, marginTop: 6, lineHeight: 17 },
  group: { backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  pressed: { backgroundColor: colors.fill },
  rowIcon: { width: 28, height: 28, borderRadius: 7, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  rowValue: { fontSize: 15, color: colors.muted, maxWidth: '55%' },
  choice: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
  choiceLabel: { fontSize: 13, color: colors.muted, fontWeight: '600', marginBottom: 8 },
  segment: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 10, padding: 3 },
  seg: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  segTextOn: { color: colors.ink, fontWeight: '700' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 7 },
  pillOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  pillText: { fontSize: 13, color: colors.ink, fontWeight: '600' },
  pillTextOn: { color: '#fff' },
  link: { color: colors.rose, fontSize: 14, fontWeight: '600' },
  signOut: { paddingVertical: 14, alignItems: 'center' },
  signOutText: { color: colors.bad, fontSize: 17 },
  delete: { alignSelf: 'center', marginTop: 18, padding: 6 },
  deleteText: { color: colors.muted, fontSize: 14, textDecorationLine: 'underline' },
  deactivateText: { color: colors.muted, fontSize: 15, fontWeight: '600', textAlign: 'center' },
}));
