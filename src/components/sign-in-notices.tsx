import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { cutNotice } from '@/src/lib/format';
import { readPendingKinds, readSecurityNotice, type PendingKinds } from '@/src/lib/arbora/ops';
import { Button, Card, IconButton, Row } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The two served sentences of the sign-in (UNDERSTORY-SURFACES-R042):
 * the `security_notice` of the session (ARBORA-IDENTITY-R036) and the
 * `notice` of the one open request for the new kinds of action
 * (ARBORA-OPS-R945.10). Both show as served, plain text and never read
 * as markup; the client writes no text of its own. The second links to
 * the request in the approvals list, and the person can close it for
 * this session: the close is held in memory only (nothing is stored),
 * so the notice comes back at the next sign-in until the request is
 * decided. The first cannot be closed and ends when the server stops
 * sending it. A refused read shows no notice: the row defines no
 * refusal state, and while arbora does not serve the reads there is
 * nothing to show.
 */
export function SignInNotices() {
  const styles = useStyles(makeStyles);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingKinds | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      // Both reads at once; a refused read leaves its notice unset.
      const [security, kinds] = await Promise.allSettled([
        readSecurityNotice(),
        readPendingKinds(),
      ]);
      if (!alive) return;
      if (security.status === 'fulfilled') setSecurityNotice(security.value);
      if (kinds.status === 'fulfilled') setPending(kinds.value);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const openApprovals = useCallback(() => {
    router.push('/approvals');
  }, []);

  if (!securityNotice && (!pending || closed)) return null;

  return (
    <View style={styles.wrap}>
      {securityNotice ? (
        <Card>
          <Text style={styles.text}>{cutNotice(securityNotice)}</Text>
        </Card>
      ) : null}
      {pending && !closed ? (
        <Card>
          <Text style={styles.text}>{cutNotice(pending.notice)}</Text>
          <Row>
            <Button label="Open approvals" onPress={openApprovals} />
            <IconButton icon="x" label="Close" onPress={() => setClosed(true)} />
          </Row>
        </Card>
      ) : null}
    </View>
  );
}

function makeStyles(t: Theme) {
  return {
    wrap: { paddingTop: t.space[1] },
    text: { ...t.type('ui'), color: t.color.cardForeground },
  };
}
