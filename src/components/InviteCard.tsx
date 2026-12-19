import { useEffect, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { myReferralCount, referralCodeFor, registerMyCode } from '../referral';
import { createStyles } from '../theme';
import { Card } from './ProfileCards';

/** Shows the user's invite code, a share button and how many friends joined with it. */
export function InviteCard({ email }: { email: string }) {
  const styles = useStyles();
  const code = referralCodeFor(email);
  const [joined, setJoined] = useState(0);

  useEffect(() => {
    let live = true;
    void registerMyCode(email).then(myReferralCount).then((n) => live && setJoined(n));
    return () => {
      live = false;
    };
  }, [email]);

  const share = () =>
    Share.share({ message: `Join me on Baddies 💄 Use my invite code ${code} when you sign up.` });

  return (
    <Card title="Invite Friends" right={`${joined} joined`}>
      <Text style={styles.copy}>Share your code. Friends enter it when they sign up.</Text>
      <View style={styles.row}>
        <View style={styles.codeBox}>
          <Text style={styles.code} selectable>
            {code}
          </Text>
        </View>
        <Pressable style={styles.shareBtn} onPress={share} accessibilityRole="button">
          <Text style={styles.shareText}>Share</Text>
        </Pressable>
      </View>
    </Card>
  );
}

const useStyles = createStyles((colors) => ({
  copy: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  codeBox: {
    flex: 1, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rose,
    backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
  },
  code: { fontSize: 20, fontWeight: '600', letterSpacing: 3, color: colors.ink },
  shareBtn: { backgroundColor: colors.inverse, borderRadius: 14, paddingHorizontal: 22, justifyContent: 'center' },
  shareText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));
