import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, cleanUsername } from '../components/Avatar';
import { Profile } from '../data/products';
import { pickPhoto, savePhoto } from '../photos';
import { useSocial } from '../SocialContext';
import { colors } from '../theme';
import { USERNAME_MESSAGE, useUsernameCheck } from '../useUsernameCheck';

type Props = { profile: Profile; onSave: (profile: Profile) => void; onClose: () => void };

/** Profile picture, display name and username. */
export function EditProfileScreen({ profile, onSave, onClose }: Props) {
  const social = useSocial();
  const me = social.me;
  const startUsername = me?.username ?? profile.username ?? '';
  const [avatar, setAvatar] = useState(profile.avatarUri ?? me?.avatar_url ?? undefined);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [name, setName] = useState(profile.displayName ?? me?.display_name ?? '');
  const [username, setUsername] = useState(startUsername);
  const [saving, setSaving] = useState(false);
  const status = useUsernameCheck(username, startUsername || undefined);
  const canSave = !saving && (status === 'available' || status === 'unchecked');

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
      const displayName = name.trim().slice(0, 40);
      if (me) {
        await social.updateMe({ username, display_name: displayName || null });
        if (avatarChanged && avatar) await social.uploadAvatar(avatar);
      }
      onSave({ ...profile, username, displayName: displayName || undefined, avatarUri: avatar });
      onClose();
    } catch (e) {
      Alert.alert('Couldn’t save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={8} style={styles.side} accessibilityRole="button">
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Edit profile</Text>
        <Pressable onPress={save} disabled={!canSave} hitSlop={8} style={styles.side} accessibilityRole="button">
          {saving ? <ActivityIndicator color={colors.rose} /> : <Text style={[styles.save, !canSave && { opacity: 0.35 }]}>Save</Text>}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Pressable onPress={choosePhoto} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel="Change profile picture">
          <Avatar uri={avatar} name={name || username || profile.email} color={me?.avatar_color} size={108} />
          <Text style={styles.changePhoto}>{avatar ? 'Change picture' : 'Add a picture'}</Text>
        </Pressable>

        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.tertiary}
          maxLength={40}
          autoComplete="name"
          textContentType="name"
          style={styles.input}
        />

        <Text style={styles.label}>Username</Text>
        <View style={[styles.input, styles.usernameBox, (status === 'taken' || status === 'invalid') && styles.inputBad]}>
          <Text style={styles.at}>@</Text>
          <TextInput
            value={username}
            onChangeText={(t) => setUsername(cleanUsername(t))}
            placeholder="username"
            placeholderTextColor={colors.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={24}
            style={styles.usernameInput}
          />
        </View>
        <Text
          style={[
            styles.status,
            status === 'available' && { color: colors.good },
            (status === 'taken' || status === 'invalid') && { color: colors.bad },
          ]}
        >
          {USERNAME_MESSAGE[status]}
        </Text>
        {!me && (
          <Text style={styles.note}>You’re not signed in to the community yet, so this is saved on this phone for now.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  side: { width: 70 },
  title: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  cancel: { fontSize: 17, color: colors.muted },
  save: { fontSize: 17, color: colors.rose, fontWeight: '800', textAlign: 'right' },
  body: { padding: 20, paddingBottom: 48 },
  avatarWrap: { alignItems: 'center', marginBottom: 24, gap: 10 },
  changePhoto: { color: colors.rose, fontWeight: '700', fontSize: 15 },
  label: { fontSize: 13, color: colors.muted, fontWeight: '700', marginBottom: 6, marginTop: 14 },
  input: {
    height: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    paddingHorizontal: 14, fontSize: 16, color: colors.ink,
  },
  inputBad: { borderColor: colors.bad },
  usernameBox: { flexDirection: 'row', alignItems: 'center' },
  at: { fontSize: 16, color: colors.muted, marginRight: 2 },
  usernameInput: { flex: 1, fontSize: 16, color: colors.ink, height: '100%' },
  status: { fontSize: 13, color: colors.muted, marginTop: 6 },
  note: { fontSize: 13, color: colors.muted, marginTop: 18, lineHeight: 18 },
});
