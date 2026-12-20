import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { FeedbackKind, ReportProblemScreen } from '../screens/ReportProblemScreen';
import { useTheme } from '../theme';

export default function ReportProblemRoute() {
  const { colors } = useTheme();
  const { profile } = useApp();
  const { kind } = useLocalSearchParams<{ kind?: FeedbackKind }>();
  return (
    <Screen bg={colors.bg}>
      <ReportProblemScreen email={profile?.email} initialKind={kind === 'suggestion' ? 'suggestion' : 'bug'} onClose={() => router.back()} />
    </Screen>
  );
}
