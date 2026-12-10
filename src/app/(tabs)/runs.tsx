import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  agentMessage,
  extractTaskId,
  listTasks,
  runAgent,
  type TaskLike,
} from '@/src/lib/arbora/ops';
import { relTime, shortId } from '@/src/lib/format';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Hint,
  IconButton,
  LoadingState,
  MonoText,
  Screen,
  ScreenHeader,
  SectionTitle,
  SettingsButton,
  StatusMessage,
  StatusPill,
  TextField,
} from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

const TIME_KEYS = ['created_at_ms', 'updated_at_ms', 'createdAt', 'updatedAt', 'created_at', 'updated_at', 'timestamp_ms', 'started_at_ms'];

function timeOf(raw: Record<string, unknown>): number | null {
  for (const key of TIME_KEYS) {
    const value = raw[key];
    if (typeof value === 'number' && value > 0) return value;
    if (typeof value === 'string' && !Number.isNaN(Number(value))) return Number(value);
  }
  return null;
}

function previewOf(raw: Record<string, unknown>): string {
  for (const key of ['prompt', 'input', 'title', 'summary', 'description', 'name', 'text']) {
    const value = raw[key];
    if (typeof value === 'string' && value.trim().length > 0) return value;
  }
  const message = raw['message'];
  if (message && typeof message === 'object') {
    const parts = (message as Record<string, unknown>)['parts'];
    if (Array.isArray(parts)) {
      const texts = parts
        .map((part) => {
          if (part && typeof part === 'object' && typeof (part as Record<string, unknown>)['text'] === 'string') {
            return (part as Record<string, unknown>)['text'] as string;
          }
          return null;
        })
        .filter((text): text is string => text !== null);
      if (texts.length > 0) return texts.join(' ');
    }
  }
  return '';
}

export default function RunsScreen() {
  const [tasks, setTasks] = useState<TaskLike[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [composer, setComposer] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<unknown>(null);
  const appState = useRef(AppState.currentState);
  const theme = useTheme();

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const next = await listTasks(30);
      setTasks(next);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await load();
    })();
    const interval = setInterval(() => {
      if (appState.current === 'active') void load(true);
    }, 15_000);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
      if (state === 'active') void load(true);
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [load]);

  const send = useCallback(async () => {
    const text = composer.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const response = await runAgent(agentMessage(text));
      let taskId = extractTaskId(response);
      if (!taskId) {
        const value = (response as Record<string, unknown>)?.['value'];
        if (value) {
          const nested = extractTaskId(value);
          taskId = nested;
        }
      }
      setComposer('');
      await load(true);
      if (taskId) router.push(`/task/${taskId}`);
    } catch (err) {
      setSendError(err);
    } finally {
      setSending(false);
    }
  }, [composer, sending, load]);

  const styles = useStyles(makeStyles);
  const refused = error !== null;

  return (
    <Screen>
      <ScreenHeader
        title="Runs"
        subtitle="Owned agent tasks through the one door"
        right={
          <>
            <IconButton icon="refresh-cw" label="Refresh runs" onPress={() => void load()} />
            <SettingsButton />
          </>
        }
      />

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <Card>
              <TextField
                placeholder="Run an agent task…"
                accessibilityLabel="Agent task prompt"
                value={composer}
                onChangeText={setComposer}
                multiline
                maxLength={4000}
              />
              <View style={styles.composerRow}>
                <Hint style={styles.composerHint}>Submitted through agents.run</Hint>
                <Button label="Send" icon="send" onPress={() => void send()} disabled={composer.trim().length === 0} busy={sending} />
              </View>
            </Card>
            <ErrorBanner error={sendError} />
            {refused && tasks.length > 0 ? (
              <>
                <ErrorBanner error={error} onRetry={() => void load()} />
                <StatusMessage status="stale" label="Stale." detail="Showing the last list the door returned." />
              </>
            ) : null}
            {tasks.length > 0 ? <SectionTitle>Recent runs</SectionTitle> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading runs…" />
          ) : refused ? (
            <ErrorBanner error={error} onRetry={() => void load()} />
          ) : (
            <EmptyState title="No runs yet." hint="Runs you or your agents start appear here. Pull to refresh." />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
            tintColor={theme.color.primary}
            colors={[theme.color.primary]}
            progressBackgroundColor={theme.color.card}
          />
        }
        renderItem={({ item }) => {
          const time = timeOf(item.raw);
          const preview = previewOf(item.raw);
          return (
            <Pressable onPress={() => router.push(`/task/${item.id}`)} accessibilityRole="button" accessibilityLabel={`Run ${item.id}, ${item.status}`}>
              {({ pressed }) => (
                <Card style={pressed ? styles.pressed : undefined}>
                  <View style={styles.itemTop}>
                    <MonoText style={styles.itemId}>{shortId(item.id, 18)}</MonoText>
                    <StatusPill status={item.status} compact />
                  </View>
                  {preview ? (
                    <Text style={styles.preview} numberOfLines={2}>
                      {preview}
                    </Text>
                  ) : null}
                  {time ? <Text style={styles.time}>{relTime(time)}</Text> : null}
                </Card>
              )}
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    composerRow: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'space-between' as const,
      gap: t.space[2],
      flexWrap: 'wrap' as const,
    },
    composerHint: { flexShrink: 1 },
    listContent: { paddingTop: t.space[2], paddingBottom: t.space[8] },
    pressed: { backgroundColor: t.color.accent },
    itemTop: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: t.space[2] },
    itemId: { flexShrink: 1 },
    preview: { ...t.type('body'), color: t.color.cardForeground },
    time: { ...t.type('meta'), color: t.color.mutedForeground },
  };
}
