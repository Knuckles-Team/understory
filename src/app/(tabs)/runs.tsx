import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  agentMessage,
  cancelTask,
  extractTaskId,
  listTasks,
  pauseAgent,
  readRunningAgents,
  resumeAgent,
  runAgent,
  type RunningAgent,
  type RunningAgents,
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
  // The running-agents view (UNDERSTORY-SURFACES-R022): the served fleet of
  // the one read, the control in flight, and the control's refusal. The
  // view holds no state of its own; the next read shows the result.
  const [fleet, setFleet] = useState<RunningAgents | null>(null);
  const [fleetLoading, setFleetLoading] = useState(true);
  const [fleetError, setFleetError] = useState<unknown>(null);
  const [controlling, setControlling] = useState<string | null>(null);
  const [controlError, setControlError] = useState<unknown>(null);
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

  const loadFleet = useCallback(async () => {
    try {
      const next = await readRunningAgents();
      setFleet(next);
      setFleetError(null);
    } catch (err) {
      setFleetError(err);
    } finally {
      setFleetLoading(false);
    }
  }, []);

  /** One control, one served call; the next read shows the result. */
  const runControl = useCallback(
    async (agent: RunningAgent, action: 'pause' | 'resume' | 'stop') => {
      if (controlling) return;
      setControlling(agent.run_id);
      setControlError(null);
      try {
        if (action === 'pause') await pauseAgent(agent.run_id);
        else if (action === 'resume') await resumeAgent(agent.run_id);
        else await cancelTask(agent.run_id);
        await loadFleet();
      } catch (err) {
        setControlError(err);
      } finally {
        setControlling(null);
      }
    },
    [controlling, loadFleet],
  );

  /** A stop asks first and names the agent. */
  const confirmStop = useCallback(
    (agent: RunningAgent) => {
      const named = agent.agent_id ? `${agent.agent_id} (${agent.run_id})` : agent.run_id;
      Alert.alert(
        'Stop agent',
        `Stop ${named}? The engine stops the run; this cannot be undone.`,
        [
          { text: 'Keep running', style: 'cancel' },
          {
            text: 'Stop',
            style: 'destructive',
            onPress: () => {
              void runControl(agent, 'stop');
            },
          },
        ],
      );
    },
    [runControl],
  );

  useEffect(() => {
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await load();
      await loadFleet();
    })();
    const interval = setInterval(() => {
      if (appState.current === 'active') {
        void load(true);
        void loadFleet();
      }
    }, 15_000);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
      if (state === 'active') {
        void load(true);
        void loadFleet();
      }
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [load, loadFleet]);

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
            <SectionTitle>Running agents</SectionTitle>
            {fleetError ? <ErrorBanner error={fleetError} onRetry={() => void loadFleet()} /> : null}
            {fleetError && fleet && fleet.agents.length > 0 ? (
              <StatusMessage status="stale" label="Stale." detail="Showing the last fleet the door returned." />
            ) : null}
            {fleetLoading ? <LoadingState label="Loading running agents…" /> : null}
            {!fleetLoading && !fleetError && fleet && fleet.agents.length === 0 ? (
              <EmptyState title="No agents running." hint="Running and waiting agents appear here." />
            ) : null}
            {fleet?.agents.map((agent) => (
              <AgentCard
                key={agent.run_id}
                agent={agent}
                busy={controlling !== null}
                onPress={(action) => {
                  if (action === 'stop') confirmStop(agent);
                  else void runControl(agent, action);
                }}
              />
            ))}
            {controlError ? <ErrorBanner error={controlError} /> : null}
            {fleet && fleet.model_limits.length > 0 ? (
              <Card>
                <Text style={styles.limitsLabel}>Model limits</Text>
                {fleet.model_limits.map((limit) => (
                  <Text key={limit.endpoint} style={styles.metaLine}>
                    {limit.endpoint}: {limit.limit === null ? 'no limit' : `${limit.limit} in flight`}
                    {typeof limit.in_use === 'number' ? ` · ${limit.in_use} in use` : ''}
                    {typeof limit.waiting === 'number' ? ` · ${limit.waiting} waiting` : ''}
                  </Text>
                ))}
              </Card>
            ) : null}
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
              void loadFleet();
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

/**
 * One running or waiting agent (UNDERSTORY-SURFACES-R022): its served
 * identity, state, stage, what it waits for and the served controls. A
 * state the client has not seen is shown by its name; the controls are the
 * served operations that apply to this agent now.
 */
function AgentCard({
  agent,
  busy,
  onPress,
}: {
  agent: RunningAgent;
  busy: boolean;
  onPress: (action: 'pause' | 'resume' | 'stop') => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Card>
      <View style={styles.itemTop}>
        <MonoText style={styles.itemId}>{agent.run_id}</MonoText>
        <StatusPill status={agent.state} compact />
      </View>
      {agent.agent_id ? <Text style={styles.metaLine}>Agent {agent.agent_id}</Text> : null}
      <Text style={styles.metaLine}>Stage: {agent.stage}</Text>
      {agent.waits_for_model ? (
        <Text style={styles.metaLine}>
          {`Waits for ${agent.waits_for_model.endpoint} at position ${agent.waits_for_model.position} (${agent.waits_for_model.waiting_ms} ms)`}
        </Text>
      ) : null}
      {agent.paused_by.length > 0 ? <Text style={styles.metaLine}>Paused by {agent.paused_by.join(', ')}</Text> : null}
      {agent.controls.length > 0 ? (
        <View style={styles.controlsRow}>
          {agent.controls.map((control) => {
            if (control === 'pause') {
              return (
                <Button key={control} label="Pause" icon="pause" onPress={() => onPress('pause')} disabled={busy} />
              );
            }
            if (control === 'resume') {
              return (
                <Button key={control} label="Resume" icon="play" onPress={() => onPress('resume')} disabled={busy} />
              );
            }
            if (control === 'stop') {
              return (
                <Button
                  key={control}
                  label="Stop"
                  icon="square"
                  variant="destructive"
                  onPress={() => onPress('stop')}
                  disabled={busy}
                />
              );
            }
            return null;
          })}
        </View>
      ) : null}
    </Card>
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
    metaLine: { ...t.type('meta'), color: t.color.mutedForeground },
    controlsRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: t.space[2], marginTop: t.space[1] },
    limitsLabel: { ...t.type('ui', 'semibold'), color: t.color.mutedForeground },
    preview: { ...t.type('body'), color: t.color.cardForeground },
    time: { ...t.type('meta'), color: t.color.mutedForeground },
  };
}
