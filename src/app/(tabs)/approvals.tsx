import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, RefreshControl, SectionList, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  approveElevation,
  decideApproval,
  listApprovals,
  listElevations,
  revokeElevation,
  type ApprovalItem,
  type ElevationView,
} from '@/src/lib/arbora/ops';
import { duration, relTime, shortId } from '@/src/lib/format';
import { notify } from '@/src/lib/notify';
import { getArboraBase } from '@/src/lib/settings';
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
  TextField,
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

/** The served notice is at most 500 characters; a longer one is cut and marked. */
const NOTICE_LIMIT = 500;

function cutNotice(notice: string): string {
  return notice.length > NOTICE_LIMIT ? `${notice.slice(0, NOTICE_LIMIT)}…` : notice;
}

function ApprovalCard({
  item,
  reason,
  onReason,
  onDecide,
  onOpenUsers,
  busy,
}: {
  item: ApprovalItem;
  reason: string;
  onReason: (approvalId: string, text: string) => void;
  onDecide: (item: ApprovalItem, decision: 'approved' | 'denied') => void;
  onOpenUsers: () => void;
  busy: boolean;
}) {
  const styles = useStyles(makeStyles);
  const gap = item.approver_gap ?? null;
  return (
    <Card>
      <Row style={styles.cardTop}>
        <StatusPill status="pending" compact />
        <StatusPill status={item.gate_class} compact />
      </Row>
      <Text style={styles.grantee} numberOfLines={1}>
        {item.op}
      </Text>
      <Text style={styles.meta}>proposed by {item.proposer}</Text>
      {gap ? (
        // A request nobody can approve: the served sentence under the
        // request, plain text and never read as markup, no params and no
        // decision (UNDERSTORY-SURFACES-R040).
        <>
          <Text style={styles.notice}>{cutNotice(gap.notice)}</Text>
          <Button label="Open user management" variant="neutral" onPress={onOpenUsers} />
        </>
      ) : (
        <>
          <Text style={styles.meta}>plan digest</Text>
          <MonoText selectable>{item.plan_digest}</MonoText>
          <TextField
            placeholder="Your reason for the decision"
            accessibilityLabel={`Reason for ${item.op}`}
            value={reason}
            onChangeText={(text) => onReason(item.approval_id, text)}
          />
          <Row>
            <Button label="Approve" icon="check" onPress={() => onDecide(item, 'approved')} disabled={busy} />
            <Button label="Deny" variant="neutral" onPress={() => onDecide(item, 'denied')} disabled={busy} />
          </Row>
        </>
      )}
    </Card>
  );
}

export default function ApprovalsScreen() {
  const [elevations, setElevations] = useState<ElevationView[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const appState = useRef(AppState.currentState);

  const load = useCallback(async (quiet = false) => {
    try {
      const [nextElevations, page] = await Promise.all([listElevations(), listApprovals()]);
      setElevations(nextElevations);
      setApprovals(page.items);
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

  const setReason = useCallback((approvalId: string, text: string) => {
    setReasons((current) => ({ ...current, [approvalId]: text }));
  }, []);

  // The way to fix a gap: the user management page of the web interface,
  // in the system browser (UNDERSTORY-SURFACES-R040).
  const openUserManagement = useCallback(() => {
    void (async () => {
      try {
        const base = await getArboraBase();
        await WebBrowser.openBrowserAsync(`${base}/users`);
      } catch {
        // The system browser refused to open; the served notice stays.
      }
    })();
  }, []);

  const decide = useCallback(
    (item: ApprovalItem, decision: 'approved' | 'denied') => {
      setBusyId(item.approval_id);
      void (async () => {
        try {
          // The decide call carries the plan digest shown, the person's
          // reason and an idempotency key; a missing reason refuses first.
          await decideApproval({
            approvalId: item.approval_id,
            decision,
            planDigest: item.plan_digest,
            reason: reasons[item.approval_id] ?? '',
          });
          setReasons((current) => {
            const next = { ...current };
            delete next[item.approval_id];
            return next;
          });
          await load(true);
        } catch (err) {
          setError(err);
        } finally {
          setBusyId(null);
        }
      })();
    },
    [reasons, load],
  );

  const needsYou = elevations.filter((e) => bucketOf(e) === 'needsYou');
  const mine = elevations.filter((e) => bucketOf(e) === 'mine');
  const active = elevations.filter((e) => bucketOf(e) === 'active');
  const history = elevations.filter((e) => bucketOf(e) === 'history');
  // A request with a gap stands before the others; the sort is stable, so
  // the served order inside each group stays as the door returned it.
  const pending = approvals
    .filter((a) => a.state === 'pending')
    .sort((a, b) => Number(Boolean(b.approver_gap)) - Number(Boolean(a.approver_gap)));

  const theme = useTheme();
  const rows: { title: string; data: (ElevationView | ApprovalItem)[] }[] = [
    ...(pending.length > 0 ? [{ title: `Approval inbox (${pending.length})`, data: pending }] : []),
    { title: `Needs you (${needsYou.length})`, data: needsYou },
    { title: 'Your requests', data: mine },
    { title: 'Active', data: active },
    { title: 'History', data: history },
  ];
  const sections = rows.filter((section) => section.data.length > 0);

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
        keyExtractor={(item) => ('approval_id' in item ? item.approval_id : item.elevation_id)}
        renderItem={({ item }) =>
          'approval_id' in item ? (
            <ApprovalCard
              item={item}
              reason={reasons[item.approval_id] ?? ''}
              onReason={setReason}
              onDecide={decide}
              onOpenUsers={openUserManagement}
              busy={busyId === item.approval_id}
            />
          ) : (
            <ElevationCard elevation={item} onApprove={confirmApprove} onRevoke={confirmRevoke} busy={busyId === item.elevation_id} />
          )
        }
        renderSectionHeader={({ section }) => <SectionTitle>{section.title}</SectionTitle>}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingTop: theme.space[2], paddingBottom: theme.space[8] }}
        ListHeaderComponent={
          error && (elevations.length > 0 || pending.length > 0) ? (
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
              title="Nothing to decide."
              hint="Approval items and elevation requests from you or agents appear here as they arrive. Use + to request a time-boxed elevation."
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
    notice: { ...t.type('ui'), color: t.color.cardForeground },
  };
}
