import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, RefreshControl, SectionList, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  approveElevation,
  listElevations,
  revokeElevation,
  type ElevationView,
} from '@/src/lib/arbora/ops';
import { duration, relTime, shortId } from '@/src/lib/format';
import { notify } from '@/src/lib/notify';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  IconButton,
  LoadingState,
  MonoText,
  Row,
  Screen,
  ScreenHeader,
  SectionTitle,
  SettingsButton,
  StatusMessage,
  StatusPill,
} from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

type Bucket = 'needsYou' | 'mine' | 'active' | 'history';

function bucketOf(e: ElevationView): Bucket {
  const status = (e.status || '').toLowerCase();
  const pending = ['pending', 'requested', 'waiting', 'awaiting_approval', 'submitted'].includes(status);
  const active = ['approved', 'active', 'granted', 'elevated'].includes(status);
  if (pending && !e.own) return 'needsYou';
  if (pending && e.own) return 'mine';
  if (active) return 'active';
  return 'history';
}

function scopeLabel(e: ElevationView): string {
  return e.scopes.map((s) => `${s.graph}:${s.action}`).join(' · ');
}

function ElevationCard({
  elevation,
  onApprove,
  onRevoke,
  busy,
}: {
  elevation: ElevationView;
  onApprove: (e: ElevationView) => void;
  onRevoke: (e: ElevationView) => void;
  busy: boolean;
}) {
  const bucket = bucketOf(elevation);
  const styles = useStyles(makeStyles);
  return (
    <Card>
      <Row style={styles.cardTop}>
        <StatusPill status={elevation.status} compact />
        {elevation.own ? <StatusPill status="yours" compact /> : null}
      </Row>
      <Text style={styles.grantee} numberOfLines={1}>
        {elevation.grantee}
      </Text>
      <Text style={styles.scopes}>{scopeLabel(elevation)}</Text>
      <Text style={styles.meta}>
        {duration(elevation.span_ms)} span · requested {relTime(elevation.requested_at_ms)}
        {bucket === 'active' && elevation.remaining_ms ? ` · ${duration(elevation.remaining_ms)} left` : ''}
      </Text>
      {elevation.justification ? (
        <Text style={styles.justification} numberOfLines={3}>
          {elevation.justification}
        </Text>
      ) : null}
      <MonoText>{shortId(elevation.elevation_id, 24)}</MonoText>
      {bucket === 'needsYou' ? (
        <Row>
          <Button label="Approve" icon="check" onPress={() => onApprove(elevation)} disabled={busy} />
          <Button label="Decline" variant="neutral" onPress={() => onRevoke(elevation)} disabled={busy} />
        </Row>
      ) : null}
      {bucket === 'mine' || bucket === 'active' ? (
        <Row>
          <Button label="Revoke" variant="destructive" onPress={() => onRevoke(elevation)} disabled={busy} />
        </Row>
      ) : null}
    </Card>
  );
}

export default function ApprovalsScreen() {
  const [elevations, setElevations] = useState<ElevationView[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const appState = useRef(AppState.currentState);

  const load = useCallback(async (quiet = false) => {
    try {
      const next = await listElevations();
      setElevations(next);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setRefreshing(false);
      setLoaded(true);
      void quiet;
    }
  }, []);

  useEffect(() => {
    // Initial pass runs asynchronously so no setState lands in the effect body.
    void (async () => {
      await load();
    })();
    const interval = setInterval(() => {
      if (appState.current === 'active') void load(true);
    }, 20_000);
    const sub = AppState.addEventListener('change', (state) => {
      appState.current = state;
      if (state === 'active') void load(true);
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [load]);

  const confirmApprove = useCallback(
    (elevation: ElevationView) => {
      const digest = elevation.request_digest.slice(0, 16);
      Alert.alert(
        'Approve elevation',
        `Grant ${scopeLabel(elevation)} to ${elevation.grantee} for ${duration(elevation.span_ms)}?\n\nYou are approving the request with digest ${digest}…`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Approve',
            onPress: () => {
              setBusyId(elevation.elevation_id);
              void (async () => {
                try {
                  await approveElevation(elevation.elevation_id, elevation.request_digest);
                  await notify('Elevation approved', `${elevation.grantee} · ${scopeLabel(elevation)}`, {
                    elevation_id: elevation.elevation_id,
                  });
                  await load(true);
                } catch (err) {
                  setError(err);
                } finally {
                  setBusyId(null);
                }
              })();
            },
          },
        ],
      );
    },
    [load],
  );

  const confirmRevoke = useCallback(
    (elevation: ElevationView) => {
      const verb = bucketOf(elevation) === 'needsYou' ? 'Decline' : 'Revoke';
      Alert.alert(
        `${verb} elevation`,
        `${verb} ${elevation.grantee}'s request for ${scopeLabel(elevation)}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: verb,
            style: 'destructive',
            onPress: () => {
              setBusyId(elevation.elevation_id);
              void (async () => {
                try {
                  await revokeElevation(elevation.elevation_id);
                  await load(true);
                } catch (err) {
                  setError(err);
                } finally {
                  setBusyId(null);
                }
              })();
            },
          },
        ],
      );
    },
    [load],
  );

  const needsYou = elevations.filter((e) => bucketOf(e) === 'needsYou');
  const mine = elevations.filter((e) => bucketOf(e) === 'mine');
  const active = elevations.filter((e) => bucketOf(e) === 'active');
  const history = elevations.filter((e) => bucketOf(e) === 'history');

  const theme = useTheme();
  const sections = [
    { title: `Needs you (${needsYou.length})`, data: needsYou },
    { title: 'Your requests', data: mine },
    { title: 'Active', data: active },
    { title: 'History', data: history },
  ].filter((section) => section.data.length > 0);

  return (
    <Screen>
      <ScreenHeader
        title="Approvals"
        subtitle="Time-boxed elevation, governed"
        right={
          <>
            <IconButton icon="plus" label="Request elevation" onPress={() => router.push('/elevation/new')} />
            <SettingsButton />
          </>
        }
      />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.elevation_id}
        renderItem={({ item }) => (
          <ElevationCard elevation={item} onApprove={confirmApprove} onRevoke={confirmRevoke} busy={busyId === item.elevation_id} />
        )}
        renderSectionHeader={({ section }) => <SectionTitle>{section.title}</SectionTitle>}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingTop: theme.space[2], paddingBottom: theme.space[8] }}
        ListHeaderComponent={
          error && elevations.length > 0 ? (
            <View>
              <ErrorBanner error={error} onRetry={() => void load()} />
              <StatusMessage status="stale" label="Stale." detail="Showing the last list the door returned." />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !loaded ? (
            <LoadingState label="Loading approvals…" />
          ) : error ? (
            <ErrorBanner error={error} onRetry={() => void load()} />
          ) : (
            <EmptyState
              title="No elevation requests."
              hint="Requests from you or agents that await approval appear here. Use + to request a time-boxed elevation."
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
            tintColor={theme.color.primary}
            colors={[theme.color.primary]}
            progressBackgroundColor={theme.color.card}
          />
        }
      />
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    cardTop: { justifyContent: 'space-between' as const },
    grantee: { ...t.type('title', 'semibold'), color: t.color.cardForeground },
    scopes: { ...t.type('ui', 'medium'), color: t.color.cardForeground },
    meta: { ...t.type('meta'), color: t.color.mutedForeground },
    justification: { ...t.type('ui'), color: t.color.cardForeground },
  };
}
