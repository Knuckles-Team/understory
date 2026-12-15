import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { cancelTask, extractOutput, getTask } from '@/src/lib/arbora/ops';
import { isTerminalStatus } from '@/src/lib/config';
import { prettyJson, relTime, shortId } from '@/src/lib/format';
import { Button, Card, ErrorBanner, Icon, IconButton, MonoText, Screen, ScreenHeader, StatusPill } from '@/src/components/ui';
import { mono, useStyles, type Theme } from '@/src/theme';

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

  const styles = useStyles(makeStyles);

  return (
    <Screen>
      <ScreenHeader
        title="Task"
        subtitle={shortId(taskId, 28)}
        onBack={() => router.back()}
        right={<IconButton icon="refresh-cw" label="Refresh task" onPress={() => void load()} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <ErrorBanner error={error} onRetry={() => void load()} />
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
          <Button label="Cancel task" icon="x-circle" variant="destructive" onPress={confirmCancel} busy={cancelling} style={styles.cancelBtn} />
        ) : null}

        <Pressable onPress={() => setShowRaw((s) => !s)} accessibilityRole="button" accessibilityState={{ expanded: showRaw }} style={styles.rawToggle}>
          <Icon name={showRaw ? 'chevron-down' : 'chevron-right'} size={16} />
          <Text style={styles.rawToggleText}>{showRaw ? 'Hide' : 'Show'} raw engine response</Text>
        </Pressable>
        {showRaw ? (
          <Card>
            <ScrollView style={styles.rawScroll} nestedScrollEnabled>
              <Text style={styles.rawText} selectable>
                {prettyJson(data)}
              </Text>
            </ScrollView>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    content: { paddingTop: t.space[2], paddingBottom: t.space[8] },
    rowBetween: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: t.space[2] },
    monoId: { flexShrink: 1, textAlign: 'right' as const },
    timeGrid: { gap: t.space[1] },
    timeLine: { ...t.type('meta'), color: c.mutedForeground },
    sectionLabel: { ...t.type('ui', 'semibold'), color: c.mutedForeground },
    output: { ...t.type('body'), color: c.cardForeground },
    cancelBtn: { marginHorizontal: t.space[4], marginTop: t.space[2] },
    rawToggle: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: t.space[1],
      minHeight: t.target.comfortable,
      marginHorizontal: t.space[4],
      marginTop: t.space[2],
    },
    rawToggleText: { ...t.type('ui', 'medium'), color: c.foreground },
    rawScroll: { maxHeight: 320 },
    rawText: { ...t.type('meta'), fontFamily: mono, color: c.mutedForeground },
  };
}
