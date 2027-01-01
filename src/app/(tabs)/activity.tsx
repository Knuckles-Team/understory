import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Pressable, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { listElevations, listTasks, type TaskLike } from '@/src/lib/arbora/ops';
import { isTerminalStatus } from '@/src/lib/config';
import { relTime } from '@/src/lib/format';
import { ensureNotificationPermissions, notify } from '@/src/lib/notify';
import { Card, EmptyState, ErrorBanner, LoadingState, Screen, ScreenHeader, SettingsButton } from '@/src/components/ui';
import { operationWords, stateWords } from '@/src/lib/words';
import { useStyles, type Theme } from '@/src/theme';

const SEEN_KEY = 'understory.activity.seen.v1';
const FEED_KEY = 'understory.activity.feed.v1';
const FEED_CAP = 100;

interface FeedItem {
  id: string;
  kind: 'task' | 'elevation';
  title: string;
  body: string;
  ts: number;
  targetId?: string;
}

interface SeenState {
  tasks: Record<string, string>;
  elevations: Record<string, string>;
}

const EMPTY_SEEN: SeenState = { tasks: {}, elevations: {} };

const FAILED = new Set(['failed', 'error', 'cancelled', 'canceled', 'rejected']);
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What a run is called in the feed: its agent, or the assistant. */
function aboutTask(task: TaskLike): string {
  const agent = task.raw['agent_id'];
  return typeof agent === 'string' && agent ? operationWords(agent) : 'Assistant';
}

export default function ActivityScreen() {
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const appState = useRef(AppState.currentState);
  const polling = useRef(false);

  const poll = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      const [seenRaw, feedRaw] = await Promise.all([
        AsyncStorage.getItem(SEEN_KEY),
        AsyncStorage.getItem(FEED_KEY),
      ]);
      const seen: SeenState = seenRaw ? { ...EMPTY_SEEN, ...(JSON.parse(seenRaw) as Partial<SeenState>) } : EMPTY_SEEN;
      const storedFeed: FeedItem[] = feedRaw ? (JSON.parse(feedRaw) as FeedItem[]) : [];

      // A refused read surfaces as the error banner; it is never read as "no changes".
      const [tasks, elevations] = await Promise.all([listTasks(30), listElevations()]);

      const events: FeedItem[] = [];
      const nextSeenTasks: Record<string, string> = {};
      const nextSeenElevations: Record<string, string> = {};
      let firstPass = Object.keys(seen.tasks).length === 0 && Object.keys(seen.elevations).length === 0;

      for (const task of tasks) {
        nextSeenTasks[task.id] = task.status;
        const previous = seen.tasks[task.id];
        if (previous === undefined) {
          if (!firstPass) {
            events.push({
              id: Crypto.randomUUID(),
              kind: 'task',
              title: aboutTask(task),
              body: 'Begins',
              ts: Date.now(),
              targetId: task.id,
            });
          }
        } else if (previous !== task.status) {
          events.push({
            id: Crypto.randomUUID(),
            kind: 'task',
            title: aboutTask(task),
            body: capital(stateWords(task.status)),
            ts: Date.now(),
            targetId: task.id,
          });
          if (isTerminalStatus(task.status)) {
            void notify(
              FAILED.has(task.status.toLowerCase()) ? 'An agent stopped' : 'An agent is done',
              `${aboutTask(task)}: ${stateWords(task.status)}`,
              { task_id: task.id },
            );
          }
        }
      }

      for (const elevation of elevations) {
        const signature = `${elevation.status}:${elevation.revision}`;
        nextSeenElevations[elevation.elevation_id] = signature;
        const previous = seen.elevations[elevation.elevation_id];
        if (previous === undefined) {
          if (!firstPass && !elevation.own) {
            events.push({
              id: Crypto.randomUUID(),
              kind: 'elevation',
              title: 'Somebody asks for rights',
              body: `${elevation.grantee} · ${elevation.scopes.map((s) => `${s.graph}:${s.action}`).join(', ')}`,
              ts: Date.now(),
              targetId: elevation.elevation_id,
            });
            void notify(
              'Somebody asks for rights',
              `${elevation.grantee} requests ${elevation.scopes.map((s) => s.graph).join(', ')}`,
              { elevation_id: elevation.elevation_id },
            );
          }
        } else if (previous !== signature) {
          events.push({
            id: Crypto.randomUUID(),
            kind: 'elevation',
            title: `Rights: ${stateWords(elevation.status)}`,
            body: elevation.grantee,
            ts: Date.now(),
            targetId: elevation.elevation_id,
          });
        }
      }

      const merged = [...events, ...storedFeed].slice(0, FEED_CAP);
      await Promise.all([
        AsyncStorage.setItem(SEEN_KEY, JSON.stringify({ tasks: nextSeenTasks, elevations: nextSeenElevations })),
        AsyncStorage.setItem(FEED_KEY, JSON.stringify(merged)),
      ]);
      setFeed(merged);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      polling.current = false;
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void ensureNotificationPermissions();
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await poll();
    })();
    const interval = setInterval(() => {
      if (appState.current === 'active') void poll();
    }, 30_000);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
      if (state === 'active') void poll();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [poll]);

  const openItem = useCallback((item: FeedItem) => {
    if (item.kind === 'task' && item.targetId) router.push(`/task/${item.targetId}`);
    else router.push('/approvals');
  }, []);

  const styles = useStyles(makeStyles);

  return (
    <Screen>
      <ScreenHeader title="Activity" subtitle="What changed while the app was open" right={<SettingsButton />} />
      <FlatList
        data={feed}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            {error && feed.length > 0 ? <ErrorBanner error={error} onRetry={() => void poll()} /> : null}
          </>
        }
        ListEmptyComponent={
          !loaded ? (
            <LoadingState label="Loading activity…" />
          ) : error ? (
            <ErrorBanner error={error} onRetry={() => void poll()} />
          ) : (
            <EmptyState title="All quiet" hint="When an agent is done or needs you, it is listed here." />
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => openItem(item)} accessibilityRole="button">
            {({ pressed }) => (
              <Card style={pressed ? styles.pressed : undefined}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemBody}>{item.body}</Text>
                <Text style={styles.itemTime}>{relTime(item.ts)}</Text>
              </Card>
            )}
          </Pressable>
        )}
      />
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    listContent: { paddingTop: t.space[2], paddingBottom: t.space[8] },
    pressed: { backgroundColor: t.color.accent },
    itemTitle: { ...t.type('ui', 'semibold'), color: t.color.cardForeground },
    itemBody: { ...t.type('ui'), color: t.color.cardForeground },
    itemTime: { ...t.type('meta'), color: t.color.mutedForeground },
  };
}
