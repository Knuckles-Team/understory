import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Page, useRead } from '@/src/components/page';
import { Button, Card, ErrorBanner, Hint, LoadingState, Row, TextField } from '@/src/components/ui';
import { invoke, invokeConfirmed } from '@/src/lib/arbora/call';
import { isRecord, unwrap } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

interface Memory {
  memory_id: string;
  text: string;
  time?: string;
}

interface Memories {
  memories: Memory[];
  next_cursor: string | null;
  enabled: boolean;
  about?: string;
}

let wanted = 50;
const readMemories = async (): Promise<Memories> => {
  const value = unwrap(await invoke('memories.list', { limit: wanted }));
  const record = (isRecord(value) ? value : {}) as Partial<Memories>;
  return {
    memories: record.memories ?? [],
    next_cursor: record.next_cursor ?? null,
    enabled: record.enabled === true,
    about: record.about,
  };
};

/** What arbora remembers about the person (UNDERSTORY-SURFACES-R048). */
export default function MemoriesScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readMemories);
  const [refusal, setRefusal] = useState<unknown>(null);
  const [fresh, setFresh] = useState('');
  const [editing, setEditing] = useState<Memory | null>(null);

  const write = async (op: string, params: Record<string, unknown>) => {
    setRefusal(null);
    try {
      await invokeConfirmed(op, params, Crypto.randomUUID());
      setEditing(null);
      setFresh('');
      await reload();
    } catch (err) {
      setRefusal(err);
    }
  };

  const remove = (memory: Memory) =>
    Alert.alert('Delete this memory', memory.text, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void write('memories.delete', { memory_id: memory.memory_id }) },
    ]);

  return (
    <Page
      title="Memories"
      subtitle="What arbora remembers"
      aside={
        <Card>
          {data?.about ? <Hint>{data.about}</Hint> : null}
          {data ? (
            <Button
              label={data.enabled ? 'Switch memory off' : 'Switch memory on'}
              variant="neutral"
              onPress={() => void write('memories.switch', { enabled: !data.enabled })}
            />
          ) : null}
          <TextField accessibilityLabel="Something to remember" placeholder="Something to remember" value={fresh} onChangeText={setFresh} multiline />
          <Button label="Remember it" icon="plus" disabled={!fresh.trim()} onPress={() => void write('memories.keep', { text: fresh.trim() })} />
        </Card>
      }
    >
      <ErrorBanner error={refusal ?? error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data && data.memories.length === 0 ? <Hint>Nothing is remembered.</Hint> : null}
      {data?.memories.map((memory) => (
        <Card key={memory.memory_id}>
          {editing?.memory_id === memory.memory_id ? (
            <>
              <TextField accessibilityLabel="Corrected text" value={editing.text} onChangeText={(text) => setEditing({ ...editing, text })} multiline />
              <Row>
                <Button label="Save" onPress={() => void write('memories.correct', { memory_id: memory.memory_id, text: editing.text })} />
                <Button label="Leave it" variant="neutral" onPress={() => setEditing(null)} />
              </Row>
            </>
          ) : (
            <>
              <Text style={styles.text} selectable>{memory.text}</Text>
              <Row>
                <Button label="Correct" variant="neutral" compact onPress={() => setEditing(memory)} />
                <Button label="Delete" variant="quiet-destructive" compact onPress={() => remove(memory)} />
              </Row>
            </>
          )}
        </Card>
      ))}
      {data?.next_cursor ? (
        <Button
          label="More"
          variant="neutral"
          onPress={() => {
            wanted += 50;
            void reload();
          }}
        />
      ) : null}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('ui'), color: t.color.cardForeground } };
}
