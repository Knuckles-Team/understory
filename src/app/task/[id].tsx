import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { cancelTask, extractOutput, getTask } from '@/src/lib/arbora/ops';
import { isTerminalStatus } from '@/src/lib/config';
import { prettyJson, relTime, shortId } from '@/src/lib/format';
import { Button, Card, ErrorBanner, MonoText, ScreenHeader, StatusPill } from '@/src/components/ui';
import { colors } from '@/src/theme';

export default function TaskDetail() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const taskId = rawId ?? '';

  const [data, setData] = useState<unknown>(null);
  const [status, setStatus] = useState<string>('unknown');
  const [error, setError] = useState<unknown>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const appState = useRef(AppState.currentState);

  const load = useCallback(async () => {
    if (!taskId) return;
    try {
      const value = await getTask(taskId);
      setData(value);
      const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
      const inner = record && typeof record['value'] === 'object' ? (record['value'] as Record<string, unknown>) : record;
      const nextStatus =
        inner && typeof inner['status'] === 'string'
          ? (inner['status'] as string)
          : inner && typeof inner['state'] === 'string'
            ? (inner['state'] as string)
            : 'unknown';
      setStatus(nextStatus);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, [taskId]);

  useEffect(() => {
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await load();
    })();
    const interval = setInterval(() => {
      if (appState.current === 'active' && !isTerminalStatus(status)) void load();
    }, 5_000);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [load, status]);

  const confirmCancel = useCallback(() => {
    Alert.alert(
      'Cancel task',
      `Cancel ${shortId(taskId, 24)}? The engine stops the run; this cannot be undone.`,
      [
        { text: 'Keep running', style: 'cancel' },
        {
          text: 'Cancel task',
          style: 'destructive',
          onPress: () => {
            setCancelling(true);
            void (async () => {
              try {
                await cancelTask(taskId);
                await load();
              } catch (err) {
                setError(err);
              } finally {
                setCancelling(false);
              }
            })();
          },
        },
      ],
    );
  }, [taskId, load]);

  const output = data ? extractOutput(data) : '';
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const inner = record && typeof record['value'] === 'object' ? (record['value'] as Record<string, unknown>) : record;
  const timeFields: [string, number][] = [];
  if (inner) {
    for (const [key, value] of Object.entries(inner)) {
      if (typeof value === 'number' && /(_at_ms|_at|_ms|time|timestamp)/i.test(key) && value > 1_000_000_000) {
        timeFields.push([key, value]);
      }
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Task"
        subtitle={shortId(taskId, 28)}
        onBack={() => router.back()}
        right={
          <Pressable onPress={() => void load()} hitSlop={8}>
            <Text style={styles.refresh}>⟳</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <View style={styles.rowBetween}>
            <StatusPill status={status} />
            <MonoText style={styles.monoId} selectable>
              {taskId}
            </MonoText>
          </View>
          {timeFields.length > 0 ? (
            <View style={styles.timeGrid}>
              {timeFields.slice(0, 4).map(([key, value]) => (
                <Text key={key} style={styles.timeLine}>
                  {key}: {relTime(value)}
                </Text>
              ))}
            </View>
          ) : null}
        </Card>

        {output && output !== '{}' ? (
          <Card>
            <Text style={styles.sectionLabel}>Output</Text>
            <Text style={styles.output} selectable>
              {output}
            </Text>
          </Card>
        ) : null}

        {!isTerminalStatus(status) ? (
          <Button label="Cancel task" tone="red" onPress={confirmCancel} busy={cancelling} style={styles.cancelBtn} />
        ) : null}

        <ErrorBanner error={error} onRetry={() => void load()} />

        <Pressable onPress={() => setShowRaw((s) => !s)}>
          <Text style={styles.rawToggle}>{showRaw ? '▾ Hide' : '▸ Show'} raw engine response</Text>
        </Pressable>
        {showRaw ? (
          <Card style={styles.rawCard}>
            <ScrollView style={styles.rawScroll} nestedScrollEnabled>
              <Text style={styles.rawText} selectable>
                {prettyJson(data)}
              </Text>
            </ScrollView>
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 40 },
  refresh: { color: colors.accent, fontSize: 20, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  monoId: { flexShrink: 1, textAlign: 'right' },
  timeGrid: { marginTop: 10, gap: 2 },
  timeLine: { color: colors.textDim, fontSize: 11 },
  sectionLabel: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  output: { color: colors.text, fontSize: 13, lineHeight: 19 },
  cancelBtn: { marginHorizontal: 16, marginTop: 10 },
  rawToggle: { color: colors.accent, fontSize: 12, marginHorizontal: 20, marginTop: 14, marginBottom: 4 },
  rawCard: { padding: 10 },
  rawScroll: { maxHeight: 320 },
  rawText: { color: colors.textDim, fontSize: 11 },
});
