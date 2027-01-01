import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  cancelTask,
  listTasks,
  pauseAgent,
  readRunningAgents,
  resumeAgent,
  type RunningAgent,
  type RunningAgents,
  type TaskLike,
} from '@/src/lib/arbora/ops';
import { openChat } from '@/src/lib/chat/open';
import { relTime } from '@/src/lib/format';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Hint,
  IconButton,
  LoadingState,
  Screen,
  ScreenHeader,
  SectionTitle,
  SettingsButton,
  StatusMessage,
  StatusPill,
} from '@/src/components/ui';
import { operationWords, stateWords, waitsForPerson } from '@/src/lib/words';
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

const codeOf = (error: unknown) => (error as { code?: string } | null)?.code;

/** The name of an agent; its own assistant answers without one. */
const agentWords = (agentId: string | null | undefined) => (agentId ? operationWords(agentId) : 'Assistant');

/** What a run is about: its words when it has some, otherwise who did it. */
function titleOf(raw: Record<string, unknown>): string {
  return previewOf(raw) || agentWords(typeof raw['agent_id'] === 'string' ? raw['agent_id'] : null);
}

export default function RunsScreen() {
  const [tasks, setTasks] = useState<TaskLike[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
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
      const named = agentWords(agent.agent_id);
      Alert.alert(
        'Stop agent',
        `Stop ${named}? What it has done so far stays. It does not go on.`,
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

  const styles = useStyles(makeStyles);
  const refused = error !== null;
  // Both reads refused for the same reason say so once.
  const sameRefusal = refused && codeOf(error) === codeOf(fleetError);
  const asking = tasks.filter((task) => waitsForPerson(task.status));
  const before = tasks.filter((task) => !waitsForPerson(task.status));
  const waiting = (fleet?.model_limits ?? []).reduce((sum, limit) => sum + (limit.waiting ?? 0), 0);

  return (
    <Screen>
      <ScreenHeader
        title="Runs"
        subtitle="What your agents do"
        right={
          <>
            <IconButton icon="plus" label="Give an agent a task" onPress={() => void openChat(null).then(() => router.navigate('/chat'))} />
            <SettingsButton />
          </>
        }
      />

      <FlatList
        data={before}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            {asking.length > 0 ? <SectionTitle>Needs you</SectionTitle> : null}
            {asking.map((task) => (
              <RunCard key={task.id} task={task} />
            ))}
            <SectionTitle>Now</SectionTitle>
            {fleetError && !sameRefusal ? <ErrorBanner error={fleetError} onRetry={() => void loadFleet()} /> : null}
            {fleetError && fleet && fleet.agents.length > 0 ? (
              <StatusMessage status="stale" label="Stale." detail="This is the last list that Arbora gave." />
            ) : null}
            {fleetLoading ? <LoadingState label="Loading running agents…" /> : null}
            {!fleetLoading && !fleetError && fleet && fleet.agents.length === 0 ? (
              <EmptyState title="No agents running." hint="Give one a task with +, or write in the chat." />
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
            {waiting > 0 ? <Hint style={styles.note}>{waiting === 1 ? 'One agent waits for a model.' : `${waiting} agents wait for a model.`}</Hint> : null}
            {refused && tasks.length > 0 ? (
              <>
                <ErrorBanner error={error} onRetry={() => void load()} />
                <StatusMessage status="stale" label="Stale." detail="This is the last list that Arbora gave." />
              </>
            ) : null}
            {before.length > 0 ? <SectionTitle>Before</SectionTitle> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading runs…" />
          ) : refused ? (
            <ErrorBanner error={error} onRetry={() => void load()} />
          ) : asking.length > 0 ? undefined : (
            <EmptyState title="No runs yet." hint="What your agents did is listed here. Pull to read it again." />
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
        renderItem={({ item }) => <RunCard task={item} />}
      />
    </Screen>
  );
}

/** One run of the person, with its words, its state and its time. */
function RunCard({ task }: { task: TaskLike }) {
  const styles = useStyles(makeStyles);
  const time = timeOf(task.raw);
  const title = titleOf(task.raw);
  return (
    <Pressable onPress={() => router.push(`/task/${task.id}`)} accessibilityRole="button" accessibilityLabel={`${title}, ${stateWords(task.status)}`}>
      {({ pressed }) => (
        <Card style={pressed ? styles.pressed : undefined}>
          <View style={styles.itemTop}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {title}
            </Text>
            <StatusPill status={task.status} compact />
          </View>
          {time ? <Text style={styles.time}>{relTime(time)}</Text> : null}
        </Card>
      )}
    </Pressable>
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
        <Text style={styles.itemTitle}>{agentWords(agent.agent_id)}</Text>
        <StatusPill status={agent.state} compact />
      </View>
      {agent.stage && agent.stage !== agent.state ? <Text style={styles.metaLine}>{stateWords(agent.stage)}</Text> : null}
      {agent.waits_for_model ? (
        <Text style={styles.metaLine}>
          {`Waits for the model ${agent.waits_for_model.endpoint}, place ${agent.waits_for_model.position} in the line`}
        </Text>
      ) : null}
      {agent.paused_by.length > 0 ? <Text style={styles.metaLine}>Paused by {agent.paused_by.join(', ')}</Text> : null}
      {agent.controls.length > 0 ? (
        <View style={styles.controlsRow}>
          {agent.controls.map((control) => {
            if (control === 'pause') {
              return (
                <Button key={control} label="Pause" icon="pause" variant="neutral" onPress={() => onPress('pause')} disabled={busy} />
              );
            }
            if (control === 'resume') {
              return (
                <Button key={control} label="Resume" icon="play" variant="neutral" onPress={() => onPress('resume')} disabled={busy} />
              );
            }
            if (control === 'stop') {
              return (
                <Button
                  key={control}
                  label="Stop"
                  icon="square"
                  variant="neutral"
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
    listContent: { paddingTop: t.space[2], paddingBottom: t.space[8] },
    pressed: { backgroundColor: t.color.accent },
    itemTop: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: t.space[2] },
    itemTitle: { ...t.type('body', 'medium'), color: t.color.cardForeground, flex: 1 },
    note: { marginHorizontal: t.space[4] + t.space[1], marginVertical: t.space[2] },
    metaLine: { ...t.type('meta'), color: t.color.mutedForeground },
    controlsRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: t.space[2], marginTop: t.space[1] },
    time: { ...t.type('meta'), color: t.color.mutedForeground },
  };
}
