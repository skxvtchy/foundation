import { SymbolView } from 'expo-symbols';
import { Image } from '../components/CachedImage';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { UNDERTONE_QUESTIONS, UNDERTONE_RESULTS, Undertone } from '../data/undertone';
import { FadeIn, PressableScale } from '../components/Motion';
import { radius, createStyles, useTheme } from '../theme';

type Props = {
  currentUndertone: Undertone;
  /** Your newest face-scan photo, shown above the quiz so you answer looking at your own skin. */
  scanPhoto?: string;
  onScan: () => void;
  onSave: (u: Undertone) => void;
  onBack: () => void;
};

export function UndertoneScreen({ currentUndertone, scanPhoto, onScan, onSave, onBack }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [answers, setAnswers] = useState<Undertone[]>([]);
  const idx = answers.length;
  const finished = idx === UNDERTONE_QUESTIONS.length;

  let result: Undertone = 'neutral';
  if (finished) {
    const counts = { cool: 0, warm: 0, neutral: 0 };
    answers.forEach((a) => counts[a]++);
    result = (Object.keys(counts) as Undertone[]).reduce((a, b) => (counts[b] > counts[a] ? b : a), 'neutral');
  }
  const r = UNDERTONE_RESULTS[result];

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={16} weight="semibold" tintColor={colors.rose} fallback={<Text style={styles.back}>‹</Text>} />
          <Text style={styles.back}>Home</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {/* Undertone starts from your scan: you read it off your own photo. */}
        {scanPhoto ? (
          <View style={styles.scanRow}>
            <Image source={{ uri: scanPhoto }} style={styles.scanImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.scanTitle}>From your face scan</Text>
              <Text style={styles.scanText}>Look at your photo in daylight as you answer.</Text>
              <Pressable onPress={onScan} hitSlop={6} accessibilityRole="button">
                <Text style={styles.scanLink}>Scan again</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <PressableScale style={styles.scanRow} onPress={onScan} accessibilityRole="button">
            <View style={[styles.scanImg, styles.scanEmpty]}>
              <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={26} tintColor={colors.rose} fallback={null} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.scanTitle}>Start with a face scan</Text>
              <Text style={styles.scanText}>Your undertone is easiest to see on a clear photo of your face.</Text>
              <Text style={styles.scanLink}>Scan my face</Text>
            </View>
          </PressableScale>
        )}
        {!finished ? (
          <FadeIn key={idx}>
            <View style={styles.progress}>
              <View style={[styles.progressFill, { width: `${((idx + 1) / UNDERTONE_QUESTIONS.length) * 100}%` }]} />
            </View>
            <Text style={styles.kicker}>
              UNDERTONE QUIZ · {idx + 1} OF {UNDERTONE_QUESTIONS.length}
            </Text>
            <Text style={styles.title}>{UNDERTONE_QUESTIONS[idx].question}</Text>
            {UNDERTONE_QUESTIONS[idx].options.map((o, i) => (
              <FadeIn key={o.label} delay={Math.min(60 + i * 50, 400)}>
                <PressableScale style={styles.option} scaleTo={0.98} onPress={() => setAnswers([...answers, o.value])} accessibilityRole="button">
                  <Text style={styles.optionText}>{o.label}</Text>
                  <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} weight="semibold" tintColor={colors.tertiary} fallback={null} />
                </PressableScale>
              </FadeIn>
            ))}
            <View style={styles.noteRow}>
              <SymbolView name={{ ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' }} size={14} tintColor={colors.muted} fallback={null} />
              <Text style={styles.noteText}>Tip: check in natural daylight for the most accurate answers.</Text>
            </View>
          </FadeIn>
        ) : (
          <FadeIn>
            <Text style={styles.kicker}>YOUR RESULT</Text>
            <Text style={styles.title}>{r.title}</Text>
            <Text style={styles.paragraph}>{r.body}</Text>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Shades to try</Text>
              {r.picks.map((p) => (
                <View key={p} style={styles.listRow}>
                  <View style={styles.bullet} />
                  <Text style={styles.listItem}>{p}</Text>
                </View>
              ))}
            </View>
            {result === currentUndertone ? (
              <View style={styles.noteRow}>
                <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={16} tintColor={colors.good} fallback={null} />
                <Text style={styles.noteText}>Your product picks already use this undertone.</Text>
              </View>
            ) : (
              <PressableScale style={styles.primaryBtn} onPress={() => onSave(result)} accessibilityRole="button">
                <Text style={styles.primaryText}>Update my product picks</Text>
              </PressableScale>
            )}
            <PressableScale style={styles.secondaryBtn} onPress={() => setAnswers([])} accessibilityRole="button">
              <SymbolView name={{ ios: 'arrow.counterclockwise', android: 'refresh', web: 'refresh' }} size={15} tintColor={colors.ink} fallback={null} />
              <Text style={styles.secondaryText}>Retake quiz</Text>
            </PressableScale>
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  scanRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, marginBottom: 20, borderRadius: radius + 4,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  scanImg: { width: 72, height: 90, borderRadius: radius, backgroundColor: colors.fill },
  scanEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseTint },
  scanTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  scanText: { fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 },
  scanLink: { fontSize: 14, fontWeight: '600', color: colors.rose, marginTop: 6 },
  header: { paddingHorizontal: 20, paddingVertical: 12, backgroundColor: colors.bg },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  back: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 48 },
  progress: { height: 4, borderRadius: 2, backgroundColor: colors.fill, overflow: 'hidden', marginBottom: 18 },
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: colors.rose },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 1.5, fontSize: 12, marginBottom: 8 },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, marginBottom: 12, letterSpacing: -0.4 },
  paragraph: { fontSize: 17, lineHeight: 26, color: colors.ink },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14,
    borderCurve: 'continuous', paddingVertical: 16, paddingHorizontal: 18, marginTop: 10,
    borderWidth: 1.5, borderColor: colors.line,
  },
  optionText: { flex: 1, fontSize: 16, color: colors.ink, fontWeight: '500' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18 },
  noteText: { flex: 1, color: colors.muted, fontSize: 14, lineHeight: 19 },
  card: { backgroundColor: colors.peach, borderRadius: radius, borderCurve: 'continuous', padding: 18, marginTop: 18, gap: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.rose },
  cardTitle: { fontWeight: '700', fontSize: 16, color: colors.ink, marginBottom: 4 },
  listItem: { flex: 1, fontSize: 15, color: colors.ink, lineHeight: 22 },
  primaryBtn: { marginTop: 20, backgroundColor: colors.rose, borderRadius: 999, padding: 16, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryBtn: {
    marginTop: 12, borderRadius: 999, padding: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600', fontSize: 16 },
}));
