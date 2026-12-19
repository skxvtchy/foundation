import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, PanResponder, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { createStyles } from '../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Extra styles for the sheet itself (padding, max height). */
  style?: StyleProp<ViewStyle>;
};

/**
 * A bottom sheet whose dark backdrop fades in while the sheet slides up (a plain
 * Modal with animationType="slide" drags the backdrop up with it). Drag the grabber
 * down, or tap outside, to close.
 */
export function BottomSheet({ visible, onClose, children, style }: Props) {
  const styles = useStyles();
  // Stay mounted while the closing animation plays.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);

  const [fade] = useState(() => new Animated.Value(0));
  const [slide] = useState(() => new Animated.Value(800));
  const height = useRef(800);

  useEffect(() => {
    if (visible) {
      slide.setValue(height.current);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.spring(slide, { toValue: 0, damping: 26, stiffness: 260, mass: 0.9, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(slide, { toValue: height.current, duration: 220, useNativeDriver: true }),
      ]).start(() => setShown(false));
    }
  }, [visible, fade, slide]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Drag down on the top of the sheet: past a third of the way (or a quick flick) closes it.
  // The refs are only read inside the gesture callbacks, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) slide.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > height.current / 3 || g.vy > 1.2) onCloseRef.current();
        else Animated.spring(slide, { toValue: 0, damping: 24, stiffness: 300, useNativeDriver: true }).start();
      },
    }),
  );

  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      {/* Rides up with the keyboard so text fields inside stay visible */}
      <KeyboardAvoidingView style={styles.lift} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
        <Animated.View
          style={[styles.sheet, style, { transform: [{ translateY: slide }] }]}
          onLayout={(e) => (height.current = e.nativeEvent.layout.height)}
        >
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={styles.grabber} />
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  lift: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg, borderTopLeftRadius: 38,
    borderTopRightRadius: 38, borderCurve: 'continuous', paddingHorizontal: 20,
  },
  handleArea: { paddingTop: 10, paddingBottom: 12, alignItems: 'center' },
  grabber: { width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line },
}));
