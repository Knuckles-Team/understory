import { useCallback, useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  listScreenSessions,
  stopAllSessions,
  stopSession,
  type ScreenSession,
  type ScreenSessions,
} from '@/src/lib/arbora/ops';
import { relTime, shortId } from '@/src/lib/format';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  MonoText,
  Screen,
  ScreenHeader,
  StatusPill,
} from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The live screen sessions (UNDERSTORY-SURFACES-R023): every session in
 * which an agent works on a screen, with its host, purpose, scope, state
 * and end time, and its steps as text. The person ends one session or all
 * of them; the stop needs no approval because it only gives control back
 * (ARBORA-FLEET-R140.9). The view shows no picture of the screen and asks
 * for none. The route names the session the view was opened for; the
 * header confirms it and the list shows every live session. The view
 * holds no state of its own: the next read shows the result.
 */
export default function SessionScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [page, setPage] = useState<ScreenSessions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      const next = await listScreenSessions();
      setPage(next);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await load();
    })();
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!page?.next_cursor || ending) return;
    setEnding(true);
    try {
      const next = await listScreenSessions(page.next_cursor);
      setPage((current) =>
        current
          ? {
              sessions: [...current.sessions, ...next.sessions],
              next_cursor: next.next_cursor,
            }
          : next,
      );
    } catch (err) {
      setError(err);
    } finally {
      setEnding(false);
    }
  }, [page, ending]);

  /** One end, one served call; the next read shows the result. */
  const end = useCallback(
    async (run: () => Promise<unknown>) => {
      if (ending) return;
      setEnding(true);
      setEndError(null);
      try {
        await run();
      } catch (err) {
        // The refusal comes from the producer and is shown with its code;
        // the client adds none. A session that did not answer stays shown
        // as the last read served it.
        setEndError(err);
      } finally {
        setEnding(false);
      }
      await load();
    },
    [ending, load],
  );

  const styles = useStyles(makeStyles);

  return (
    <Screen>
      <ScreenHeader
        title="Sessions"
        subtitle={rawId ? `Session ${shortId(rawId, 20)}` : 'Live screen sessions through the one door'}
      />
      <FlatList
        data={page?.sessions ?? []}
        keyExtractor={(item) => item.session_id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            {error ? <ErrorBanner error={error} onRetry={() => void load()} /> : null}
            {loading ? <LoadingState label="Loading sessions…" /> : null}
            {!loading && !error && page && page.sessions.length === 0 ? (
              <EmptyState title="No live sessions." hint="Sessions in which an agent works on a screen appear here." />
            ) : null}
          </View>
        }
        ListFooterComponent={
          <View>
            {endError ? <ErrorBanner error={endError} /> : null}
            {page && page.sessions.length > 0 ? (
              <Button
                label="End all sessions"
                icon="square"
                variant="destructive"
                onPress={() => void end(() => stopAllSessions())}
                disabled={ending}
                style={styles.endAll}
              />
            ) : null}
            {page?.next_cursor ? (
              <Button
                label="Load more sessions"
                icon="chevron-down"
                onPress={() => void loadMore()}
                disabled={ending}
                style={styles.endAll}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => <SessionCard session={item} busy={ending} onEnd={() => void end(() => stopSession(item.session_id))} />}
      />
    </Screen>
  );
}

/**
 * One live session: its served identity, state, host, purpose, scope and
 * times, and its steps as text. A state the client has not seen is shown
 * by its name. The end gives the control back and needs no approval.
 */
function SessionCard({
  session,
  busy,
  onEnd,
}: {
  session: ScreenSession;
  busy: boolean;
  onEnd: () => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Card>
      <View style={styles.itemTop}>
        <MonoText style={styles.itemId}>{session.session_id}</MonoText>
        <StatusPill status={session.state} compact />
      </View>
      {session.host_record_id ? <Text style={styles.metaLine}>Host {session.host_record_id}</Text> : null}
      {session.requester ? <Text style={styles.metaLine}>Requested by {session.requester}</Text> : null}
      {session.purpose ? <Text style={styles.metaLine}>Purpose: {session.purpose}</Text> : null}
      {session.scope ? <Text style={styles.metaLine}>Scope: {session.scope}</Text> : null}
      {session.class ? <Text style={styles.metaLine}>Class: {session.class}</Text> : null}
      {typeof session.start_ms === 'number' && session.start_ms > 0 ? (
        <Text style={styles.metaLine}>Started {relTime(session.start_ms)}</Text>
      ) : null}
      {typeof session.end_ms === 'number' && session.end_ms > 0 ? (
        <Text style={styles.metaLine}>Ended {relTime(session.end_ms)}</Text>
      ) : null}
      {session.steps.length > 0 ? (
        <View style={styles.steps}>
          <Text style={styles.stepsLabel}>Steps</Text>
          {session.steps.map((step, index) => (
            <Text key={`${session.session_id}-step-${index}`} style={styles.step}>
              {step}
            </Text>
          ))}
        </View>
      ) : null}
      <Button label="End session" icon="square" variant="destructive" onPress={onEnd} disabled={busy} style={styles.endBtn} />
    </Card>
  );
}

function makeStyles(t: Theme) {
  return {
    listContent: { padding: t.space[4], gap: t.space[3], paddingBottom: t.space[8] },
    itemTop: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: t.space[2] },
    itemId: { flexShrink: 1 },
    metaLine: { ...t.type('meta'), color: t.color.mutedForeground },
    steps: { gap: t.space[1] },
    stepsLabel: { ...t.type('ui', 'semibold'), color: t.color.mutedForeground },
    step: { ...t.type('body'), color: t.color.cardForeground },
    endBtn: { marginTop: t.space[2], alignSelf: 'flex-start' as const },
    endAll: { marginTop: t.space[2] },
  };
}
