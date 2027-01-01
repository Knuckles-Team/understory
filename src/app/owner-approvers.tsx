import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { ArboraError } from '@/src/lib/arbora/client';
import {
  chooseOwnerApprovers,
  readOwnerApprovers,
  type OwnerApprovers,
} from '@/src/lib/arbora/ops';
import {
  Button,
  Card,
  ErrorBanner,
  IconButton,
  LoadingState,
  MonoText,
  Row,
  Screen,
  ScreenHeader,
  SectionTitle,
} from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/** The two codes that end the question with the served message. */
const END_CODES = new Set(['IDENTITY_OWNER_CHOICE_ANSWERED', 'IDENTITY_OWNER_NOT_SOLE']);

/**
 * The first owner's one question (UNDERSTORY-SURFACES-R041): while the
 * producer answers `unasked`, the screen holds the served question and
 * every group with its served sentence. No answer is selected in
 * advance. Accept asks for the second factor through approvals.reauth
 * and then sends the answer with the digest of the list on the screen;
 * decline sends the answer at once; closing sends nothing and the
 * question comes back at the next sign-in until it is answered. The
 * state is the producer's; the client never claims the second factor
 * and adds no refusal code of its own.
 */
export default function OwnerApproversScreen() {
  const styles = useStyles(makeStyles);
  const [offer, setOffer] = useState<OwnerApprovers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await readOwnerApprovers();
      if (next && next.state === 'unasked') {
        setOffer(next);
        setEnded(false);
        setError(null);
      } else {
        // The state is the producer's: the question is not open here.
        setOffer(null);
        router.replace('/chat');
      }
    } catch (err) {
      setOffer(null);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // The initial read runs asynchronously and the loading state is the
    // initial state, so no setState lands in the effect body.
    void (async () => {
      await load();
    })();
  }, [load]);

  const handleRefusal = useCallback(
    async (err: unknown, choice: 'accept' | 'decline', listDigest: string) => {
      const code = err instanceof ArboraError ? err.code : '';
      // The refusal comes from the producer and is shown with its
      // message; the client adds no code.
      setError(err);
      if (code === 'IDENTITY_OWNER_LIST_CHANGED') {
        // The list changed: load the new list and ask again.
        try {
          const fresh = await readOwnerApprovers();
          if (fresh && fresh.state === 'unasked') {
            setOffer(fresh);
            setEnded(false);
          } else {
            // The question is no longer open: the state is the producer's.
            router.replace('/chat');
          }
        } catch (reloadErr) {
          setError(reloadErr);
        }
        return;
      }
      if (code === 'IDENTITY_OWNER_REAUTH_REQUIRED' && choice === 'accept') {
        // Ask for the second factor again: one retry, which re-runs the
        // reauth for the same digest — the list on the screen did not change.
        try {
          await chooseOwnerApprovers({ choice, listDigest });
          router.replace('/chat');
        } catch (retryErr) {
          setError(retryErr);
        }
        return;
      }
      if (END_CODES.has(code)) {
        // The question ends with the served message.
        setEnded(true);
      }
    },
    [],
  );

  const answer = useCallback(
    async (choice: 'accept' | 'decline') => {
      if (!offer || busy) return;
      setBusy(true);
      setError(null);
      try {
        await chooseOwnerApprovers({ choice, listDigest: offer.list_digest });
        // One confirmed answer for exactly the list the owner saw.
        router.replace('/chat');
      } catch (err) {
        await handleRefusal(err, choice, offer.list_digest);
      } finally {
        setBusy(false);
      }
    },
    [offer, busy, handleRefusal],
  );

  const close = useCallback(() => {
    // Closing the question sends nothing; it comes back at the next
    // sign-in until it is answered.
    router.replace('/chat');
  }, []);

  return (
    <Screen>
      <ScreenHeader
        title="Owner approvers"
        right={<IconButton icon="x" label="Close" onPress={close} />}
      />
      <ScrollView contentContainerStyle={styles.body}>
        {error ? (
          <ErrorBanner
            error={error}
            onRetry={() => {
              setError(null);
              setLoading(true);
              void load();
            }}
          />
        ) : null}
        {loading ? (
          <LoadingState label="Loading the question…" />
        ) : offer ? (
          <>
            <Text style={styles.question}>{offer.question}</Text>
            <SectionTitle>Approver groups</SectionTitle>
            {offer.groups.map((group) => (
              <Card key={group.group_id}>
                <Text style={styles.groupId}>{group.group_id}</Text>
                <Text style={styles.approves}>{group.approves}</Text>
                <MonoText>{group.scopes.join(' · ')}</MonoText>
              </Card>
            ))}
            {ended ? null : (
              <Row style={styles.answers}>
                <Button
                  label="Accept"
                  icon="check"
                  onPress={() => void answer('accept')}
                  disabled={busy}
                />
                <Button
                  label="Decline"
                  variant="neutral"
                  onPress={() => void answer('decline')}
                  disabled={busy}
                />
              </Row>
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    body: { padding: t.space[4], gap: t.space[3], paddingBottom: t.space[8] },
    question: { ...t.type('title', 'semibold'), color: t.color.foreground },
    groupId: { ...t.type('ui', 'medium'), color: t.color.cardForeground },
    approves: { ...t.type('ui'), color: t.color.cardForeground },
    answers: { justifyContent: 'flex-end' as const },
  };
}
