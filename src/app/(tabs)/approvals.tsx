import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  MonoText,
  ScreenHeader,
  SectionTitle,
  StatusPill,
} from '@/src/components/ui';
import { colors } from '@/src/theme';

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
  return (
    <Card>
      <View style={styles.cardTop}>
        <StatusPill status={elevation.status} compact />
        {elevation.own ? (
          <View style={styles.ownBadge}>
            <Text style={styles.ownText}>yours</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.grantee} numberOfLines={1}>
        {elevation.grantee}
      </Text>
      <Text style={styles.scopes}>{scopeLabel(elevation)}</Text>
      <Text style={styles.meta}>
        {duration(elevation.span_ms)} span · requested {relTime(elevation.requested_at_ms)}
        {bucket === 'active' && elevation.remaining_ms
          ? ` · ${duration(elevation.remaining_ms)} left`
          : ''}
      </Text>
      {elevation.justification ? (
        <Text style={styles.justification} numberOfLines={3}>
          {elevation.justification}
        </Text>
      ) : null}
      <MonoText style={styles.idLine}>{shortId(elevation.elevation_id, 24)}</MonoText>
      {bucket === 'needsYou' ? (
        <View style={styles.actions}>
          <Button label="Approve" onPress={() => onApprove(elevation)} disabled={busy} />
          <Button label="Decline" tone="ghost" onPress={() => onRevoke(elevation)} disabled={busy} />
        </View>
      ) : null}
      {bucket === 'mine' || bucket === 'active' ? (
        <View style={styles.actions}>
          <Button label="Revoke" tone="red" onPress={() => onRevoke(elevation)} disabled={busy} />
        </View>
      ) : null}
    </Card>
  );
}

export default function ApprovalsScreen() {
  const [elevations, setElevations] = useState<ElevationView[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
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

  const renderRow = ({ item }: { item: ElevationView }) => (
    <ElevationCard
      elevation={item}
      onApprove={confirmApprove}
      onRevoke={confirmRevoke}
      busy={busyId === item.elevation_id}
    />
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Approvals"
        subtitle="time-boxed elevation, governed"
        right={
          <Pressable onPress={() => router.push('/elevation/new')} hitSlop={8}>
            <Text style={styles.addBtn}>＋</Text>
          </Pressable>
        }
      />
      <FlatList
        data={elevations}
        keyExtractor={(item) => item.elevation_id}
        renderItem={renderRow}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            {needsYou.length > 0 ? <SectionTitle>Needs you ({needsYou.length})</SectionTitle> : null}
            {mine.length > 0 ? <SectionTitle>Your requests</SectionTitle> : null}
            {active.length > 0 ? <SectionTitle>Active</SectionTitle> : null}
            {history.length > 0 ? <SectionTitle>History</SectionTitle> : null}
            {elevations.length === 0 && !error ? (
              <EmptyState
                title="No elevation requests"
                hint="Requests from you or agents awaiting approval appear here. Tap ＋ to request a time-boxed elevation."
              />
            ) : null}
          </>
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
      />
      <ErrorBanner error={error} onRetry={() => void load()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  addBtn: { color: colors.accent, fontSize: 22, fontWeight: '600', lineHeight: 24 },
  listContent: { paddingBottom: 32 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ownBadge: {
    backgroundColor: 'rgba(4,189,136,0.12)',
    borderColor: 'rgba(4,189,136,0.4)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ownText: { color: colors.accent, fontSize: 10, fontWeight: '700' },
  grantee: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 8 },
  scopes: { color: colors.accent, fontSize: 12, marginTop: 3 },
  meta: { color: colors.textDim, fontSize: 11, marginTop: 5 },
  justification: { color: colors.textDim, fontSize: 12, marginTop: 6, lineHeight: 17 },
  idLine: { marginTop: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
