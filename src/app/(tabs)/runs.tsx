import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  agentMessage,
  extractTaskId,
  listTasks,
  runAgent,
  type TaskLike,
} from '@/src/lib/arbora/ops';
import { relTime, shortId } from '@/src/lib/format';
import { Button, Card, EmptyState, ErrorBanner, MonoText, ScreenHeader, StatusPill } from '@/src/components/ui';
import { colors } from '@/src/theme';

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

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Runs"
        subtitle="owned agent tasks through the one door"
        right={
          <Pressable onPress={() => void load()} hitSlop={8}>
            <Text style={styles.refresh}>⟳</Text>
          </Pressable>
        }
      />

      <Card style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Run an agent task…"
          placeholderTextColor={colors.textDim}
          value={composer}
          onChangeText={setComposer}
          multiline
          maxLength={4000}
        />
        <View style={styles.composerRow}>
          <Text style={styles.hint}>Submitted through agents.run</Text>
          <Button label="Send" onPress={() => void send()} disabled={composer.trim().length === 0} busy={sending} />
        </View>
      </Card>
      <ErrorBanner error={sendError} />

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loading ? (
            <EmptyState title="Loading tasks…" />
          ) : (
            <EmptyState
              title="No tasks yet"
              hint="Runs you or your agents start will appear here. Pull to refresh."
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        renderItem={({ item }) => {
          const time = timeOf(item.raw);
          const preview = previewOf(item.raw);
          return (
            <Pressable onPress={() => router.push(`/task/${item.id}`)}>
              <Card>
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
            </Pressable>
          );
        }}
      />
      <ErrorBanner error={error} onRetry={() => void load()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  refresh: { color: colors.accent, fontSize: 20, fontWeight: '700' },
  composer: { marginTop: 4 },
  input: {
    color: colors.text,
    fontSize: 14,
    minHeight: 44,
    maxHeight: 120,
    textAlignVertical: 'top',
    paddingVertical: 4,
  },
  composerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  hint: { color: colors.textDim, fontSize: 11 },
  listContent: { paddingBottom: 32 },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemId: { flexShrink: 1 },
  preview: { color: colors.text, fontSize: 13, marginTop: 6, lineHeight: 18 },
  time: { color: colors.textDim, fontSize: 11, marginTop: 6 },
});
