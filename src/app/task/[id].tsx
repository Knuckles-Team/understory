import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { RunDetails } from '@/src/components/run-details';
import { cancelTask, extractOutput, getTask } from '@/src/lib/arbora/ops';
import { isTerminalStatus } from '@/src/lib/config';
import { prettyJson, relTime } from '@/src/lib/format';
import { Button, Card, ErrorBanner, Icon, IconButton, MonoText, Screen, ScreenHeader, StatusPill } from '@/src/components/ui';
import { RichText } from '@/src/components/rich-text';
import { stateWords } from '@/src/lib/words';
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
      'Stop the run',
      'Stop this run? What it has done so far stays. It does not go on.',
      [
        { text: 'Keep running', style: 'cancel' },
        {
          text: 'Stop it',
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
  const styles = useStyles(makeStyles);

  return (
    <Screen>
      <ScreenHeader
        title="Run"
        subtitle={stateWords(status)}
        onBack={() => router.back()}
        right={<IconButton icon="refresh-cw" label="Refresh task" onPress={() => void load()} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <ErrorBanner error={error} onRetry={() => void load()} />
        <Card>
          <View style={styles.rowBetween}>
            <StatusPill status={status} />
            {typeof inner?.['updated_at_ms'] === 'number' ? <Text style={styles.timeLine}>{relTime(inner['updated_at_ms'])}</Text> : null}
          </View>
          {typeof inner?.['message'] === 'string' ? <Text style={styles.output}>{inner['message']}</Text> : null}
        </Card>

        {output ? (
          <Card>
            <RichText text={output} />
          </Card>
        ) : null}

        {!isTerminalStatus(status) ? (
          <Button label="Stop the run" icon="x-circle" variant="destructive" onPress={confirmCancel} busy={cancelling} style={styles.cancelBtn} />
        ) : null}

        {typeof inner?.['run_id'] === 'string' ? <RunDetails runId={inner['run_id']} /> : null}

        <Pressable onPress={() => setShowRaw((s) => !s)} accessibilityRole="button" accessibilityState={{ expanded: showRaw }} style={styles.rawToggle}>
          <Icon name={showRaw ? 'chevron-down' : 'chevron-right'} size={16} />
          <Text style={styles.rawToggleText}>{showRaw ? 'Hide' : 'Show'} the technical record</Text>
        </Pressable>
        {showRaw ? (
          <Card>
            <ScrollView style={styles.rawScroll} nestedScrollEnabled>
              <MonoText selectable>{taskId}</MonoText>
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
    timeLine: { ...t.type('meta'), color: c.mutedForeground },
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
