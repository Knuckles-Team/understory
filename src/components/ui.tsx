import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, statusTone, toneColor } from '@/src/theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function StatusPill({ status, compact = false }: { status: string; compact?: boolean }) {
  const tone = statusTone(status);
  const color = toneColor(tone);
  return (
    <View style={[styles.pill, { borderColor: `${color}66` }, compact && styles.pillCompact]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {status}
      </Text>
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.emptyHint}>{hint}</Text> : null}
    </View>
  );
}

export function LoadingState({ label }: { label?: string }) {
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.accent} />
      {label ? <Text style={styles.emptyHint}>{label}</Text> : null}
    </View>
  );
}

export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const err = error as { message?: string; code?: string; requestId?: string; httpStatus?: number };
  return (
    <View style={styles.errorCard}>
      <Text style={styles.errorTitle}>{err.code ? `${err.code}` : 'Error'}</Text>
      <Text style={styles.errorText}>{err.message ?? String(error)}</Text>
      {err.requestId ? (
        <Text style={styles.errorMeta} selectable>
          request_id: {err.requestId}
          {err.httpStatus ? ` · HTTP ${err.httpStatus}` : ''}
        </Text>
      ) : null}
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <SafeAreaView edges={['top']} style={styles.headerSafe}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.headerSide}>
            <Text style={styles.headerBack}>‹ Back</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSide} />
        )}
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.headerSide, styles.headerRight]}>{right}</View>
      </View>
    </SafeAreaView>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  tone = 'accent',
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'red' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    tone === 'accent' ? colors.accent : tone === 'red' ? 'rgba(240,176,166,0.18)' : colors.cardStrong;
  const fg = tone === 'accent' ? '#16251a' : tone === 'red' ? colors.red : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function MonoText({ children, style, selectable }: { children: ReactNode; style?: ViewStyle | TextStyle; selectable?: boolean }) {
  return (
    <Text style={[styles.mono, style]} selectable={selectable}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 5,
  },
  pillCompact: { paddingHorizontal: 6, paddingVertical: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  empty: { paddingVertical: 48, alignItems: 'center', gap: 8, paddingHorizontal: 32 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  emptyHint: { color: colors.textDim, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  errorCard: {
    backgroundColor: 'rgba(240,176,166,0.08)',
    borderColor: 'rgba(240,176,166,0.35)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginHorizontal: 16,
    marginVertical: 6,
    gap: 4,
  },
  errorTitle: { color: colors.red, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  errorText: { color: colors.text, fontSize: 13, lineHeight: 18 },
  errorMeta: { color: colors.textDim, fontSize: 11 },
  retryBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  retryText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  headerSafe: { backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerSide: { width: 84, justifyContent: 'center' },
  headerRight: { alignItems: 'flex-end' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerBack: { color: colors.accent, fontSize: 15 },
  headerTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  headerSubtitle: { color: colors.textDim, fontSize: 11, marginTop: 1 },
  sectionTitle: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: {
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 14, fontWeight: '700' },
  mono: {
    fontFamily: undefined,
    color: colors.textDim,
    fontSize: 11,
  },
});
