import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Page, useRead } from '@/src/components/page';
import { Button, Card, ErrorBanner, Hint, LoadingState } from '@/src/components/ui';
import { invoke, invokeConfirmed } from '@/src/lib/arbora/call';
import { isRecord, unwrap } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

interface Stop {
  stopped: boolean;
  reason?: string;
  by?: string;
}

const readState = async () => {
  const state = unwrap(await invoke('agents.autonomy.state', {}));
  return (isRecord(state) ? state : {}) as { own?: Stop; all?: Stop };
};

/** Stop every agent of the person, and allow them again (UNDERSTORY-SURFACES-R047). */
export default function StopAgentsScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readState);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);

  const send = async (op: string) => {
    setBusy(true);
    setRefusal(null);
    try {
      await invokeConfirmed(op, { scope: 'own' }, Crypto.randomUUID());
    } catch (err) {
      setRefusal(err);
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const confirmStop = () =>
    Alert.alert('Stop all my agents', 'Every agent of yours stops now and none starts until you allow it again.', [
      { text: 'Keep them running', style: 'cancel' },
      { text: 'Stop all', style: 'destructive', onPress: () => void send('agents.autonomy.stop') },
    ]);

  const own = data?.own?.stopped === true;

  return (
    <Page title="Stop all agents">
      <ErrorBanner error={refusal ?? error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data ? (
        <Card>
          <Text style={styles.text}>{own ? 'Your agents are stopped.' : 'Your agents may run.'}</Text>
          {data.all?.stopped ? <Hint>An administrator has stopped all agents of this arbora.</Hint> : null}
          {own ? (
            <Button label="Allow them again" icon="play" busy={busy} onPress={() => void send('agents.autonomy.lift')} />
          ) : (
            <Button label="Stop all my agents" icon="x-octagon" variant="destructive" busy={busy} onPress={confirmStop} />
          )}
        </Card>
      ) : null}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('title', 'semibold'), color: t.color.cardForeground } };
}
