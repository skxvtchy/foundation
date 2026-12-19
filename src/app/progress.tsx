import { PremiumOnly } from '../components/PremiumOnly';
import { Image } from '../components/CachedImage';
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  GestureResponderEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useApp } from "../AppDataContext";
import { PressableScale } from "../components/Motion";
import { Screen } from "../components/Screen";
import { daysBetween, formatDate } from "../dates";
import { skinScoreOn } from "../skinScore";
import { currentStreak } from "../stats";
import { createStyles, radius, useTheme } from "../theme";

/** Your first and latest skin photos, side by side, with a handle to drag between them. */
function ProgressRouteInner() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { entries } = useApp();
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const first = photos[photos.length - 1];
  const latest = photos[0];
  const [width, setWidth] = useState(0);
  const [split, setSplit] = useState(0.5);
  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/");
  // Children ignore touches, so locationX is measured across the whole photo.
  const drag = (e: GestureResponderEvent) =>
    width > 0 &&
    setSplit(Math.min(0.97, Math.max(0.03, e.nativeEvent.locationX / width)));

  const logged = new Set(entries.map((e) => e.date));
  const photoSet = new Set(photos.map((e) => e.date));
  const weeks =
    first && latest
      ? Math.max(0, Math.round(daysBetween(first.date, latest.date) / 7))
      : 0;
  const rows =
    first && latest
      ? [
          {
            label: "Routine score",
            from: skinScoreOn(first.date, logged, photoSet),
            to: skinScoreOn(latest.date, logged, photoSet),
          },
          { label: "Photos", from: 1, to: photos.length },
          { label: "Day streak", from: 1, to: currentStreak(entries) },
        ]
      : [];

  return (
    <Screen>
      <View style={styles.bar}>
        <Pressable
          onPress={close}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <SymbolView
            name={{
              ios: "chevron.left",
              android: "arrow_back",
              web: "arrow_back",
            }}
            size={18}
            tintColor={colors.ink}
          />
        </Pressable>
        <Text style={styles.barTitle}>Your progress</Text>
        <View style={{ width: 18 }} />
      </View>

      {!first || !latest || first.id === latest.id ? (
        <View style={styles.empty}>
          <Text style={styles.title}>Two photos to compare</Text>
          <Text style={styles.sub}>
            Take a skin photo or face scan on two different days and they’ll
            show here side by side.
          </Text>
          <PressableScale
            style={styles.primary}
            onPress={() => router.replace("/scan")}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Start a face scan</Text>
          </PressableScale>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.title}>
              {weeks >= 1
                ? `${weeks} week${weeks === 1 ? "" : "s"}, side by side`
                : `${daysBetween(first.date, latest.date)} days, side by side`}
            </Text>
            <Text style={styles.sub}>Drag the handle to compare.</Text>

            <View
              style={styles.compare}
              onLayout={(e) => {
                setWidth(e.nativeEvent.layout.width);
              }}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={drag}
              onResponderMove={drag}
              accessibilityLabel={`Your skin on ${formatDate(first.date)} and ${formatDate(latest.date)}`}
            >
              <View style={styles.fill} pointerEvents="none">
                <Image source={{ uri: latest.photoUri }} style={styles.img} />
                <View style={[styles.clip, { width: width * split }]}>
                  <Image
                    source={{ uri: first.photoUri }}
                    style={[styles.img, { width }]}
                  />
                </View>
                <View style={[styles.divider, { left: width * split - 1 }]} />
                <View style={[styles.handle, { left: width * split - 18 }]}>
                  <SymbolView
                    name={{
                      ios: "chevron.left.chevron.right",
                      android: "code",
                      web: "code",
                    }}
                    size={14}
                    tintColor={colors.ink}
                  />
                </View>
                <View style={[styles.tag, { left: 12 }]}>
                  <Text style={styles.tagText}>{formatDate(first.date)}</Text>
                </View>
                <View style={[styles.tag, { right: 12 }]}>
                  <Text style={styles.tagText}>{formatDate(latest.date)}</Text>
                </View>
              </View>
            </View>

            <View style={styles.table}>
              {rows.map((r, i) => {
                const d = r.to - r.from;
                return (
                  <View
                    key={r.label}
                    style={[styles.row, i > 0 && styles.rowLine]}
                  >
                    <Text style={styles.rowLabel}>{r.label}</Text>
                    <Text style={styles.rowVal}>
                      {r.from} → {r.to}
                    </Text>
                    <View
                      style={[
                        styles.delta,
                        d < 0 && { backgroundColor: colors.badSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.deltaText,
                          d < 0 && { color: colors.bad },
                        ]}
                      >
                        {d >= 0 ? `+${d}` : d}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <PressableScale
              style={styles.primary}
              onPress={() => router.push("/share-progress")}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>Share my progress</Text>
            </PressableScale>
          </View>
        </>
      )}
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  barTitle: { fontSize: 16, fontWeight: "500", color: colors.ink },
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  empty: { flex: 1, justifyContent: "center", paddingHorizontal: 24, gap: 10 },
  title: {
    fontSize: 26,
    fontWeight: "400",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  sub: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 20,
  },
  compare: {
    aspectRatio: 3 / 4,
    borderRadius: radius + 4,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.roseSoft,
  },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  img: { position: "absolute", top: 0, left: 0, height: "100%", width: "100%" },
  clip: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  divider: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: "#fff",
  },
  handle: {
    position: "absolute",
    top: "50%",
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  tag: {
    position: "absolute",
    top: 12,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { fontSize: 12, color: colors.ink },
  table: {
    marginTop: 14,
    backgroundColor: colors.card,
    borderRadius: radius,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowLabel: { flex: 1, fontSize: 15, color: colors.ink },
  rowVal: { fontSize: 14, color: colors.muted, fontVariant: ["tabular-nums"] },
  delta: {
    backgroundColor: colors.goodSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 40,
    alignItems: "center",
  },
  deltaText: {
    fontSize: 12,
    color: colors.good,
    fontVariant: ["tabular-nums"],
  },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
  primary: {
    backgroundColor: colors.inverse,
    borderRadius: 999,
    paddingVertical: 17,
    alignItems: "center",
    marginTop: 8,
  },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "500" },
}));

export default function ProgressRoute() {
  return (
    <PremiumOnly icon={{ ios: 'square.split.2x1', android: 'compare', web: 'compare' }} title="See your progress" body="Your first and latest photos side by side, with a slider to compare how your skin has changed.">
      <ProgressRouteInner />
    </PremiumOnly>
  );
}
