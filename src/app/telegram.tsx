import * as Crypto from 'expo-crypto';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Page, useRead } from '@/src/components/page';
import { Button, Card, ErrorBanner, Hint, LoadingState, MonoText, SectionTitle } from '@/src/components/ui';
import { invoke, invokeConfirmed } from '@/src/lib/arbora/call';
import { rowsOf, type Row } from '@/src/lib/arbora/held';
import { relTime } from '@/src/lib/format';
import { useStyles, type Theme } from '@/src/theme';

const readLinks = async () => rowsOf(await invoke('messaging.links.list', {}));

interface Code {
  code: string;
  ends_at_ms: number;
  write?: string;
}

/** Link a Telegram account with a short code, and unlink it (UNDERSTORY-SURFACES-R046). */
export default function TelegramScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readLinks);
  const [code, setCode] = useState<Code | null>(null);
  const [copied, setCopied] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);

  const act = async (work: () => Promise<void>) => {
    setRefusal(null);
    try {
      await work();
    } catch (err) {
      setRefusal(err);
    }
  };

  const ask = () =>
    act(async () => {
      setCopied(false);
      setCode((await invokeConfirmed('messaging.links.code', {}, Crypto.randomUUID())) as Code);
    });

  const remove = (link: Row) =>
    Alert.alert('Remove this link', `${String(link['account'] ?? link['platform'])} can then no longer talk to your agents.`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          void act(async () => {
            await invokeConfirmed('messaging.links.remove', { link_id: link['link_id'] }, Crypto.randomUUID());
            await reload();
          }),
      },
    ]);

  const line = code ? code.write || code.code : '';

  return (
    <Page
      title="Telegram"
      aside={
        <Card>
          <Hint>Get a code, then send it to the bot in Telegram. It works once and for a short time.</Hint>
          <Button label="Get a code" icon="key" onPress={() => void ask()} />
          {code ? (
            <>
              <MonoText selectable>{line}</MonoText>
              <Hint>{`Ends ${relTime(code.ends_at_ms)}.`}</Hint>
              <Button
                label={copied ? 'Copied' : 'Copy'}
                icon="copy"
                variant="neutral"
                onPress={() => void act(async () => setCopied(await Clipboard.setStringAsync(line)))}
              />
            </>
          ) : null}
        </Card>
      }
    >
      <ErrorBanner error={refusal ?? error} onRetry={() => void reload()} />
      <SectionTitle>Linked accounts</SectionTitle>
      {loading ? <LoadingState /> : null}
      {data?.length === 0 ? <Hint>No account is linked.</Hint> : null}
      {data?.map((link) => (
        <Card key={String(link['link_id'])}>
          <Text style={styles.text}>{`${String(link['platform'] ?? '')} ${String(link['account'] ?? '')}`}</Text>
          <Button label="Remove" variant="destructive" onPress={() => remove(link)} />
        </Card>
      ))}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('ui'), color: t.color.cardForeground } };
}
