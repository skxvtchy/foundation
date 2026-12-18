import { Alert } from 'react-native';

export const REPORT_REASONS = ['Spam or scam', 'Nudity or sexual content', 'Harassment or hate', 'Something else'];

/** Sends a report for one reason, then thanks the person (or explains what went wrong). */
export function sendReport(username: string, send: (reason: string) => Promise<void>, reason: string) {
  send(reason)
    .then(() => Alert.alert('Thanks for telling us', `We’ll review @${username}. Their account is private until then.`))
    .catch((e: Error) => Alert.alert('Couldn’t report', e.message));
}

/** Asks why, sends the report, then thanks the person. */
export function reportFlow(
  username: string,
  send: (reason: string) => Promise<void>,
  what: 'post' | 'account' = 'account',
) {
  Alert.alert(`Report ${what === 'post' ? 'this post' : `@${username}`}`, `Why are you reporting it? @${username} will be made private while we review it.`, [
    ...REPORT_REASONS.map((reason) => ({ text: reason, onPress: () => sendReport(username, send, reason) })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
