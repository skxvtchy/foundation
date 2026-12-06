import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { UNDERTONE_QUESTIONS, UNDERTONE_RESULTS, Undertone } from '../data/undertone';
import { colors, radius } from '../theme';

type Props = {
  currentUndertone: Undertone;
  onSave: (u: Undertone) => void;
  onBack: () => void;
};

export function UndertoneScreen({ currentUndertone, onSave, onBack }: Props) {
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
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={styles.back}>‹ Home</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {!finished ? (
          <>
            <Text style={styles.kicker}>
              UNDERTONE QUIZ · {idx + 1} OF {UNDERTONE_QUESTIONS.length}
            </Text>
            <Text style={styles.title}>{UNDERTONE_QUESTIONS[idx].question}</Text>
            {UNDERTONE_QUESTIONS[idx].options.map((o) => (
              <Pressable key={o.label} style={styles.option} onPress={() => setAnswers([...answers, o.value])}>
                <Text style={styles.optionText}>{o.label}</Text>
              </Pressable>
            ))}
            <Text style={styles.note}>Tip: check in natural daylight for the most accurate answers.</Text>
          </>
        ) : (
          <>
            <Text style={styles.kicker}>YOUR RESULT</Text>
            <Text style={styles.title}>{r.title}</Text>
            <Text style={styles.paragraph}>{r.body}</Text>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Shades to try</Text>
              {r.picks.map((p) => (
                <Text key={p} style={styles.listItem}>• {p}</Text>
              ))}
            </View>
            {result === currentUndertone ? (
              <Text style={styles.note}>✓ Your product picks already use this undertone.</Text>
            ) : (
              <Pressable style={styles.primaryBtn} onPress={() => onSave(result)}>
                <Text style={styles.primaryText}>Update my product picks</Text>
              </Pressable>
            )}
            <Pressable style={styles.secondaryBtn} onPress={() => setAnswers([])}>
              <Text style={styles.secondaryText}>Retake quiz</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  back: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20 },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 1.5, fontSize: 12, marginBottom: 8 },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: 12 },
  paragraph: { fontSize: 17, lineHeight: 26, color: colors.ink },
  option: {
    backgroundColor: colors.card, borderRadius: 12, padding: 16, marginTop: 10,
    borderWidth: 2, borderColor: colors.line,
  },
  optionText: { fontSize: 16, color: colors.ink, fontWeight: '500' },
  note: { color: colors.muted, marginTop: 18, fontSize: 14 },
  card: { backgroundColor: colors.peach, borderRadius: radius, padding: 16, marginTop: 18, gap: 6 },
  cardTitle: { fontWeight: '700', fontSize: 16, color: colors.ink, marginBottom: 4 },
  listItem: { fontSize: 15, color: colors.ink, lineHeight: 22 },
  primaryBtn: { marginTop: 20, backgroundColor: colors.rose, borderRadius: 12, padding: 16, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryBtn: {
    marginTop: 20, borderRadius: 12, padding: 16, alignItems: 'center',
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600', fontSize: 16 },
});
