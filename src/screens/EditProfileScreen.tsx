import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, cleanUsername } from '../components/Avatar';
import { Profile } from '../data/products';
import { pickPhoto, savePhoto } from '../photos';
import { useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';
import { USERNAME_MESSAGE, useUsernameCheck } from '../useUsernameCheck';

type Props = { profile: Profile; onSave: (profile: Profile) => void; onClose: () => void };

const BIO_MAX = 150;

/** Profile picture, username and description. */
export function EditProfileScreen({ profile, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const social = useSocial();
  const me = social.me;
  const startUsername = me?.username ?? profile.username ?? '';
  const [avatar, setAvatar] = useState(profile.avatarUri ?? me?.avatar_url ?? undefined);
  const [avatarChanged, setAvatarChanged] = useState(false);
  // No username yet: start from the handle your profile already shows (the start of your email).
  const [username, setUsername] = useState(startUsername || cleanUsername(profile.email.split('@')[0]));
  const [bio, setBio] = useState(me?.bio ?? profile.bio ?? '');
  const [saving, setSaving] = useState(false);
  const status = useUsernameCheck(username, startUsername || undefined);
  const canSave = !saving && (status === 'available' || status === 'unchecked');
  const bad = status === 'taken' || status === 'invalid';

  const choosePhoto = () =>
    Alert.alert('Profile picture', undefined, [
      { text: 'Take photo', onPress: () => pick('camera') },
      { text: 'Choose from library', onPress: () => pick('library') },
      ...(avatar ? [{ text: 'Remove picture', style: 'destructive' as const, onPress: () => (setAvatar(undefined), setAvatarChanged(true)) }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  const pick = async (source: 'camera' | 'library') => {
    try {
      const p = await pickPhoto(source, false, source === 'camera');
      if (!p) return;
      setAvatar(await savePhoto(p.uri));
      setAvatarChanged(true);
    } catch {
      // Cancelled or permission denied; pickPhoto already explained.
    }
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const description = bio.trim().slice(0, BIO_MAX);
      // Profiles now show your username as the name, so any old display name is cleared.
      if (me) {
        await social.updateMe({ username, display_name: null, bio: description || null });
        if (avatarChanged && avatar) await social.uploadAvatar(avatar);
      }
      onSave({ ...profile, username, displayName: undefined, bio: description || undefined, avatarUri: avatar });
      onClose();
    } catch (e) {
      Alert.alert('Couldn’t save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.grouped }}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={8} style={styles.side} accessibilityRole="button">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Edit profile</Text>
        <Pressable onPress={save} disabled={!canSave} hitSlop={8} style={styles.side} accessibilityRole="button">
          {saving ? <ActivityIndicator color={colors.rose} /> : <Text style={[styles.save, !canSave && { opacity: 0.35 }]}>Done</Text>}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Pressable onPress={choosePhoto} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel="Change profile picture">
          <View>
            <Avatar uri={avatar} name={username || profile.email} color={me?.avatar_color} size={112} />
            <View style={styles.camBadge}>
              <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={15} tintColor="#fff" fallback={<Text style={{ color: '#fff' }}>📷</Text>} />
            </View>
          </View>
          <Text style={styles.changePhoto}>{avatar ? 'Edit picture' : 'Add picture'}</Text>
        </Pressable>

        <View style={styles.group}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Username</Text>
            <View style={styles.rowField}>
              <Text style={styles.at}>@</Text>
              <TextInput
                value={username}
                onChangeText={(t) => setUsername(cleanUsername(t))}
                placeholder="username"
                placeholderTextColor={colors.tertiary}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={24}
                style={[styles.fieldInput, bad && { color: colors.bad }]}
                accessibilityLabel="Username"
              />
            </View>
          </View>
          <View style={styles.sep} />
          <View style={[styles.row, styles.rowTop]}>
            <Text style={[styles.rowLabel, { paddingTop: 2 }]}>Description</Text>
            <TextInput
              value={bio}
              onChangeText={(t) => setBio(t.slice(0, BIO_MAX))}
              placeholder="Your skin, your vibe, your holy grails"
              placeholderTextColor={colors.tertiary}
              multiline
              maxLength={BIO_MAX}
              style={[styles.fieldInput, styles.bioInput]}
              accessibilityLabel="Description"
            />
          </View>
        </View>

        <View style={styles.foot}>
          <Text
            style={[styles.status, status === 'available' && { color: colors.good }, bad && { color: colors.bad }]}
            numberOfLines={2}
          >
            {USERNAME_MESSAGE[status]}
          </Text>
          <Text style={styles.count}>
            {bio.length}/{BIO_MAX}
          </Text>
        </View>
        {!me && <Text style={styles.note}>You’re not signed in to the community yet, so this is saved on this phone for now.</Text>}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  side: { width: 70 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  cancel: { fontSize: 17, color: colors.muted },
  save: { fontSize: 17, color: colors.rose, fontWeight: '800', textAlign: 'right' },
  body: { padding: 16, paddingBottom: 48 },
  avatarWrap: { alignItems: 'center', marginTop: 8, marginBottom: 28, gap: 12 },
  camBadge: {
    position: 'absolute', right: 0, bottom: 0, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.rose,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.grouped,
  },
  changePhoto: { color: colors.rose, fontWeight: '700', fontSize: 15 },
  group: { backgroundColor: colors.card, borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 52, gap: 12 },
  rowTop: { alignItems: 'flex-start', paddingVertical: 14 },
  rowLabel: { width: 96, fontSize: 16, color: colors.ink, fontWeight: '600' },
  rowField: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  at: { fontSize: 16, color: colors.muted, marginRight: 1 },
  fieldInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 14 },
  bioInput: { minHeight: 88, paddingVertical: 0, textAlignVertical: 'top', lineHeight: 21 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, marginTop: 8 },
  status: { flex: 1, fontSize: 13, color: colors.muted },
  count: { fontSize: 13, color: colors.tertiary },
  note: { fontSize: 13, color: colors.muted, marginTop: 18, lineHeight: 18, paddingHorizontal: 16 },
}));
