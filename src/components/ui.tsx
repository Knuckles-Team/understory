/**
 * Shared primitives in the browser frontend's design language. Build screens
 * from these; do not add a parallel button, card or status vocabulary.
 */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { endSession } from '@/src/lib/auth/tokens';
import { stateWords } from '@/src/lib/words';
import { mono, statusTone, toneColors, useStyles, useTheme, type Theme } from '@/src/theme';

export type IconName = ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme();
  return <Feather name={name} size={size} color={color ?? theme.color.foreground} />;
}

/** A screen's page field, kept clear of side system bars in landscape.
 *  Below the wide breakpoint the content fills the window. At or above it
 *  the content is a centred column no wider than the breakpoint, unless
 *  the screen fills it with parts of its own. The keyboard takes its height
 *  from the page, and the system bar takes its own, so a field and its button
 *  always stay in sight. */
/** True where a bar at the lower edge already keeps clear of the system bar. */
export const LowerEdgeTaken = createContext(false);

export function Screen({ children, style, fill = false }: { children: ReactNode; style?: ViewStyle; fill?: boolean }) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = !fill && width >= theme.layout.wide;
  const taken = useContext(LowerEdgeTaken);
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, style]}>
      <SafeAreaView edges={taken ? ['left', 'right'] : ['left', 'right', 'bottom']} style={styles.phoneColumn}>
        <View style={wide ? styles.wideColumn : styles.phoneColumn}>{children}</View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

/** Reading surface: opaque card fill, decorative border, flat by default. */
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Status label: the status text is always shown; the tone only reinforces it. */
export function StatusPill({ status, compact = false }: { status: string; compact?: boolean }) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const { fg, surface } = toneColors(theme, statusTone(status));
  return (
    <View style={[styles.pill, { backgroundColor: surface }, compact && styles.pillCompact]}>
      <Text style={[styles.pillText, { color: fg }]} numberOfLines={1}>
        {stateWords(status)}
      </Text>
    </View>
  );
}

export type StatusKind = 'loading' | 'empty' | 'stale' | 'denied' | 'error' | 'success' | 'pending';

const STATUS: Record<StatusKind, { label: string; icon: IconName; alert: boolean; tone: 'neutral' | 'warning' | 'danger' | 'success' }> = {
  loading: { label: 'Loading…', icon: 'loader', alert: false, tone: 'neutral' },
  empty: { label: 'Nothing here yet.', icon: 'inbox', alert: false, tone: 'neutral' },
  stale: { label: 'Stale.', icon: 'clock', alert: false, tone: 'warning' },
  denied: { label: 'Denied.', icon: 'slash', alert: true, tone: 'danger' },
  error: { label: 'Error.', icon: 'alert-triangle', alert: true, tone: 'danger' },
  success: { label: 'Succeeded.', icon: 'check-circle', alert: false, tone: 'success' },
  pending: { label: 'Pending.', icon: 'watch', alert: false, tone: 'warning' },
};

/** One item's or one view's state, in words: seven states, each with its own text. */
export function StatusMessage({ status, label, detail }: { status: StatusKind; label?: string; detail?: string }) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const meta = STATUS[status];
  const { fg } = toneColors(theme, meta.tone);
  return (
    <View
      style={styles.status}
      accessible
      accessibilityRole={meta.alert ? 'alert' : 'text'}
      accessibilityLiveRegion={meta.alert ? 'assertive' : 'polite'}
    >
      {status === 'loading' ? <ActivityIndicator color={theme.color.mutedForeground} /> : <Icon name={meta.icon} size={22} color={fg} />}
      <Text style={[styles.statusLabel, { color: meta.tone === 'neutral' ? theme.color.foreground : fg }]}>{label ?? meta.label}</Text>
      {detail ? <Text style={styles.statusDetail}>{detail}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return <StatusMessage status="empty" label={title} detail={hint} />;
}

export function LoadingState({ label }: { label?: string }) {
  return <StatusMessage status="loading" label={label} />;
}

const DENIED = new Set(['UNAUTHENTICATED', 'FORBIDDEN', 'SCOPE_REQUIRED', 'PERMISSION_DENIED', 'NO_CREDENTIAL']);

/**
 * A refusal from the door: the state in words, the code, the message, the
 * request id with the HTTP status, and a retry when the screen offers one.
 */
export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  if (!error) return null;
  const err = error as { message?: string; code?: string; requestId?: string; httpStatus?: number };
  const denied = (err.code && DENIED.has(err.code)) || err.httpStatus === 401 || err.httpStatus === 403;
  const meta = STATUS[denied ? 'denied' : 'error'];
  return (
    <View style={styles.refusal}>
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.refusalBody}>
        <View style={styles.refusalHead}>
          <Icon name={meta.icon} size={18} color={theme.color.destructive} />
          <Text style={styles.refusalText}>{err.message ?? String(error)}</Text>
        </View>
        <View style={styles.refusalHead}>
          <Text style={styles.refusalState}>{meta.label}</Text>
          <Text style={styles.refusalCode}>{err.code ? `${err.code}` : 'Error'}</Text>
        </View>
        {err.requestId ? (
          <Text style={styles.refusalMeta} selectable>
            request_id: {err.requestId}
            {err.httpStatus ? ` · HTTP ${err.httpStatus}` : ''}
          </Text>
        ) : null}
      </View>
      {err.code === 'NO_CREDENTIAL' ? (
        <Button label="Sign in" icon="log-in" onPress={() => void endSession()} style={styles.refusalRetry} />
      ) : onRetry ? <Button label="Retry" variant="neutral" icon="refresh-cw" onPress={onRetry} style={styles.refusalRetry} /> : null}
    </View>
  );
}

/** Top bar on the chrome material: back, title, subtitle and one action. */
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
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <SafeAreaView edges={['top']} style={styles.headerSafe}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back" style={styles.headerBack}>
            <Icon name="chevron-left" size={22} color={theme.color.foreground} />
            <Text style={styles.headerBackText}>Back</Text>
          </Pressable>
        ) : null}
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.headerRight}>{right}</View> : null}
      </View>
      <View style={styles.headerLine} />
    </SafeAreaView>
  );
}

/** An icon-only header action with an accessible label. */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

/** The header actions of every tab: everything arbora can do, and Settings. */
export function SettingsButton() {
  return (
    <Row>
      <IconButton icon="grid" label="Everything arbora can do" onPress={() => router.push('/everything')} />
      <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
    </Row>
  );
}

/**
 * The tab bar label: one line that shrinks to fit instead of truncating, so
 * every tab keeps its whole word at the system text size.
 */
export function TabLabel({ title, focused }: { title: string; focused: boolean }) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[styles.tabLabel, { color: focused ? theme.color.foreground : theme.color.mutedForeground }]}
    >
      {title}
    </Text>
  );
}

export function SectionTitle({ children, flush = false }: { children: ReactNode; flush?: boolean }) {
  const styles = useStyles(makeStyles);
  return (
    <Text style={[styles.sectionTitle, flush && styles.sectionFlush]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const styles = useStyles(makeStyles);
  return <View style={[styles.row, style]}>{children}</View>;
}

export type ButtonVariant = 'primary' | 'neutral' | 'destructive' | 'quiet-destructive';

/** Every action: primary submit, neutral, or destructive; at least 44 dp tall. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  busy = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  /** Less space at the sides, for several buttons in one row. */
  compact?: boolean;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const c = theme.color;
  const off = disabled || busy;
  const fg = off ? c.mutedForeground : variant === 'primary' ? c.primaryForeground : variant === 'destructive' ? c.destructiveForeground : variant === 'quiet-destructive' ? c.destructive : c.buttonNeutralForeground;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: off
            ? c.muted
            : variant === 'primary'
              ? c.primary
              : variant === 'destructive'
                ? c.destructive
                : variant === 'quiet-destructive'
                  ? 'transparent'
                  : pressed
                  ? c.buttonNeutralActive
                  : c.buttonNeutral,
        },
        variant === 'quiet-destructive' && { borderWidth: 1, borderColor: c.destructive, opacity: pressed ? 0.7 : 1 },
        compact && styles.buttonCompact,
        variant === 'primary' && !off && { backgroundImage: theme.gradient.action, opacity: pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** A selectable choice: the selected one carries the accent fill and the ring border. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

/** Single- or multi-line text entry with a meaningful control boundary. */
export function TextField({ style, multiline, ...props }: TextInputProps & { style?: TextStyle }) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <TextInput
      placeholderTextColor={theme.color.mutedForeground}
      selectionColor={theme.color.ring}
      multiline={multiline}
      style={[styles.field, multiline && styles.fieldMultiline, style]}
      {...props}
    />
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

export function MonoText({ children, style, selectable }: { children: ReactNode; style?: TextStyle; selectable?: boolean }) {
  const styles = useStyles(makeStyles);
  return (
    <Text style={[styles.mono, style]} selectable={selectable}>
      {children}
    </Text>
  );
}

/** Body text in the secondary ink. */
export function Hint({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const styles = useStyles(makeStyles);
  return <Text style={[styles.hint, style]}>{children}</Text>;
}

/** A labelled tile: a title, a state line and label/value pairs. */
export function Tile({
  title,
  state,
  facts,
  selected = false,
  onPress,
}: {
  title: string;
  state?: string;
  facts?: [string, string][];
  selected?: boolean;
  onPress?: () => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected } : undefined}
      style={({ pressed }) => [styles.tile, selected && styles.tileSelected, pressed && styles.tilePressed]}
    >
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      {state ? (
        <Text style={styles.tileState} numberOfLines={1}>
          {state}
        </Text>
      ) : null}
      {facts?.map(([label, value]) => (
        <View key={label} style={styles.tileFact}>
          <Text style={styles.tileFactLabel}>{label}</Text>
          <Text style={styles.tileFactValue} numberOfLines={2}>
            {value}
          </Text>
        </View>
      ))}
    </Pressable>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    screen: { flex: 1, backgroundColor: c.background },
    phoneColumn: { flex: 1 },
    wideColumn: { flex: 1, width: '100%' as const, maxWidth: t.layout.wide, alignSelf: 'center' as const },
    card: {
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: t.radius.surface,
      padding: t.space[4],
      marginHorizontal: t.space[4],
      marginVertical: t.space[2],
      gap: t.space[2],
      ...t.elevation(1),
    },
    pill: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      alignSelf: 'flex-start' as const,
      borderRadius: t.radius.control,
      paddingHorizontal: t.space[2],
      paddingVertical: t.space[1],
    },
    pillCompact: { paddingHorizontal: t.space[2] },
    pillText: { ...t.type('meta', 'medium') },
    status: { paddingVertical: t.space[8], paddingHorizontal: t.space[6], alignItems: 'center' as const, gap: t.space[2] },
    statusLabel: { ...t.type('title', 'semibold'), textAlign: 'center' as const },
    statusDetail: { ...t.type('ui'), color: c.mutedForeground, textAlign: 'center' as const },
    refusal: {
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: t.radius.surface,
      padding: t.space[4],
      marginHorizontal: t.space[4],
      marginVertical: t.space[2],
      gap: t.space[2],
      ...t.elevation(1),
    },
    refusalBody: { gap: t.space[2] },
    refusalHead: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2] },
    refusalState: { ...t.type('meta', 'medium'), color: c.destructive },
    refusalCode: { ...t.type('meta'), color: c.mutedForeground },
    refusalText: { ...t.type('body', 'medium'), color: c.foreground, flex: 1 },
    refusalMeta: { ...t.type('meta'), fontFamily: mono, color: c.mutedForeground },
    refusalRetry: { alignSelf: 'flex-start' as const, marginTop: t.space[1] },
    headerSafe: { backgroundColor: c.chrome, },
    header: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      paddingHorizontal: t.space[3],
      paddingVertical: t.space[2],
      minHeight: 56,
      gap: t.space[2],
    },
    headerLine: { height: 2, backgroundImage: t.gradient.line },
    headerBack: { flexDirection: 'row' as const, alignItems: 'center' as const, minHeight: t.target.comfortable, paddingRight: t.space[2] },
    headerBackText: { ...t.type('ui', 'medium'), color: c.foreground },
    headerCenter: { flex: 1, paddingHorizontal: t.space[1] },
    headerTitle: { ...t.type('heading', 'semibold'), color: c.foreground },
    headerSubtitle: { ...t.type('meta'), color: c.mutedForeground },
    headerRight: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[1] },
    iconButton: {
      width: t.target.comfortable,
      height: t.target.comfortable,
      borderRadius: t.radius.control,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    iconButtonPressed: { backgroundColor: c.buttonNeutralActive },
    sectionTitle: {
      ...t.type('ui', 'semibold'),
      color: c.mutedForeground,
      marginHorizontal: t.space[4] + t.space[1],
      marginTop: t.space[4],
      marginBottom: t.space[1],
    },
    sectionFlush: { marginHorizontal: t.space[2] },
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2], flexWrap: 'wrap' as const },
    button: {
      flexDirection: 'row' as const,
      minHeight: t.target.comfortable,
      borderRadius: t.radius.control,
      paddingVertical: t.space[2],
      paddingHorizontal: t.space[4],
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: t.space[2],
    },
    buttonCompact: { paddingHorizontal: t.space[2] },
    buttonText: { ...t.type('ui', 'medium'), textAlign: 'center' as const, flexShrink: 1 },
    chip: {
      minHeight: t.target.comfortable,
      justifyContent: 'center' as const,
      paddingHorizontal: t.space[3],
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: c.input,
      backgroundColor: c.field,
    },
    chipSelected: { backgroundColor: c.accent, borderColor: c.ring },
    chipText: { ...t.type('ui'), color: c.mutedForeground },
    chipTextSelected: { ...t.type('ui', 'medium'), color: c.accentForeground },
    field: {
      ...t.type('body'),
      color: c.foreground,
      backgroundColor: c.field,
      borderColor: c.input,
      borderWidth: 1,
      borderRadius: t.radius.control,
      minHeight: t.target.comfortable,
      paddingHorizontal: t.space[3],
      paddingVertical: t.space[2],
    },
    fieldMultiline: { minHeight: 88, textAlignVertical: 'top' as const },
    fieldLabel: { ...t.type('ui', 'medium'), color: c.foreground, marginBottom: t.space[1] },
    mono: { ...t.type('meta'), fontFamily: mono, color: c.mutedForeground },
    hint: { ...t.type('ui'), color: c.mutedForeground },
    tabLabel: { ...t.type('meta', 'medium'), textAlign: 'center' as const },
    tile: {
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: t.radius.surface,
      padding: t.space[3],
      gap: t.space[1],
    },
    tileSelected: { borderColor: c.ring, backgroundColor: c.accent },
    tilePressed: { backgroundColor: c.accent },
    tileTitle: { ...t.type('ui', 'semibold'), color: c.cardForeground },
    tileState: { ...t.type('meta'), color: c.mutedForeground },
    tileFact: { flexDirection: 'row' as const, gap: t.space[2] },
    tileFactLabel: { ...t.type('meta'), color: c.mutedForeground, minWidth: 72 },
    tileFactValue: { ...t.type('meta'), color: c.cardForeground, flex: 1 },
  };
}
