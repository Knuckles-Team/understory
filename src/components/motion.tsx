/** The two movements of the app. Both stand still for a person who asked for less motion. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { useStyles, useTheme, type Theme } from '@/src/theme';

function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (live) setStill(Boolean(reduced));
    });
    return () => {
      live = false;
    };
  }, []);
  return still;
}

/** New content rises a little and fades in, once. */
export function Appear({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const still = useStill();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const move = Animated.timing(shown, { toValue: 1, duration: still ? 0 : theme.motion.context, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [shown, still, theme]);
  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [theme.space[2], 0] });
  return <Animated.View style={{ opacity: shown, transform: [{ translateY: rise }] }}>{children}</Animated.View>;
}

const DOTS = [0, 1, 2];

/** Three dots that breathe while an agent works. */
export function Working() {
  const styles = useStyles(makeStyles);
  const still = useStill();
  const [beat] = useState(() => new Animated.Value(0));
  const loop = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    if (still) return;
    loop.current = Animated.loop(Animated.timing(beat, { toValue: 3, duration: 1200, useNativeDriver: true }));
    loop.current.start();
    return () => loop.current?.stop();
  }, [beat, still]);
  return (
    <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {DOTS.map((dot) => (
        <Animated.View
          key={dot}
          style={[styles.dot, { opacity: beat.interpolate({ inputRange: [dot - 1, dot, dot + 1], outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' }) }]}
        />
      ))}
    </View>
  );
}

function makeStyles(t: Theme) {
  return {
    dots: { flexDirection: 'row' as const, gap: t.space[1], alignItems: 'center' as const },
    dot: { width: t.space[2], height: t.space[2], borderRadius: t.space[1], backgroundColor: t.color.primary },
  };
}
