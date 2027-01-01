import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Answer, OperationRunner } from '@/src/components/operation';
import { Page, useRead } from '@/src/components/page';
import { Button, Card, ErrorBanner, Hint, LoadingState, Row } from '@/src/components/ui';
import { loadCatalog, type Operation } from '@/src/lib/arbora/catalog';
import { invoke, invokeConfirmed } from '@/src/lib/arbora/call';
import { cursorOf, isRecord, rowsOf } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

interface Schedule {
  id: string;
  name: string;
  state: string;
  expression: string | null;
  next_run_ms: number | null;
}

/** Every page of the list, ordered by name as arbora orders it. */
const readSchedules = async () => {
  const all: Schedule[] = [];
  let cursor: string | null = null;
  do {
    const answer: unknown = await invoke('evolution.schedules.list', cursor ? { cursor, limit: 100 } : { limit: 100 });
    all.push(...(rowsOf(answer) as unknown as Schedule[]));
    cursor = cursorOf(answer);
  } while (cursor && all.length < 500);
  return all;
};

const span = (ms: number) => {
  const units: [number, string][] = [[86_400_000, 'day'], [3_600_000, 'hour'], [60_000, 'minute'], [1000, 'second']];
  const [size, word] = units.find(([unit]) => ms % unit === 0) ?? [1000, 'second'];
  const count = Math.round(ms / size);
  return count === 1 ? word : `${count} ${word}s`;
};

const when = (ms: number) => new Date(ms).toLocaleString();

/** The stored timing in words; a timing without words stays as arbora wrote it. */
export function timingWords(expression: string | null): string {
  let spec: unknown;
  try {
    spec = JSON.parse(expression ?? 'null');
  } catch {
    return expression ?? '';
  }
  if (!isRecord(spec)) return 'No timing is named';
  const { interval, cron, one_shot: once } = spec;
  if (isRecord(interval) && typeof interval['every_ms'] === 'number') return `Every ${span(interval['every_ms'])}`;
  if (isRecord(once) && typeof once['at_ms'] === 'number') return `Once, ${when(once['at_ms'])}`;
  if (isRecord(cron)) {
    const { minute = '*', hour = '*', ...rest } = cron as Record<string, string>;
    const other = Object.entries(rest).filter(([, value]) => value !== '*');
    const days = other.map(([key, value]) => `, ${key.replace(/_/g, ' ')} ${value}`).join('');
    if (/^\d+$/.test(hour) && /^\d+$/.test(minute)) return `At ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} UTC${days}`;
    return `At minute ${minute}, hour ${hour} (UTC)${days}`;
  }
  return expression ?? '';
}

const STATES: Record<string, string> = { active: 'Active', paused: 'Paused', awaiting_owner: 'Waits for you to enable it' };

/** One card for each schedule with its own buttons (UNDERSTORY-SURFACES-R049). */
export default function SchedulesScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readSchedules);
  const [runs, setRuns] = useState<{ name: string; value: unknown } | null>(null);
  const [form, setForm] = useState<Operation | null>(null);
  const [refusal, setRefusal] = useState<unknown>(null);

  const act = async (work: () => Promise<void>) => {
    setRefusal(null);
    try {
      await work();
    } catch (err) {
      setRefusal(err);
    }
  };

  const write = (op: string, name: string) =>
    act(async () => {
      await invokeConfirmed(op, { name }, Crypto.randomUUID());
      await reload();
    });

  const remove = (name: string) =>
    Alert.alert('Delete this schedule', `${name} does not run again.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete it', style: 'destructive', onPress: () => void write('schedules.delete', name) },
    ]);

  const create = () =>
    act(async () => {
      const found = (await loadCatalog()).find((one) => one.id === 'schedules.create');
      if (!found) throw new Error('You may not make schedules.');
      setForm(found);
    });

  return (
    <Page
      title="Schedules"
      aside={
        <>
          {form ? <Button label="Close the form" variant="neutral" onPress={() => setForm(null)} /> : <Button label="New schedule" icon="plus" onPress={() => void create()} />}
          {form ? <OperationRunner operation={form} onDone={() => void reload()} /> : null}
        </>
      }
    >
      <ErrorBanner error={refusal ?? error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data?.length === 0 ? <Hint>Nothing is scheduled.</Hint> : null}
      {data?.map((one) => (
        <Card key={one.id}>
          <Text style={styles.text}>{one.name}</Text>
          <Hint>{timingWords(one.expression)}</Hint>
          {one.next_run_ms ? <Hint>{`Next run: ${when(one.next_run_ms)}`}</Hint> : null}
          <Hint>{STATES[one.state] ?? one.state}</Hint>
          <Row style={styles.oneRow}>
            {one.state === 'active' ? (
              <Button label="Pause" compact style={styles.action} variant="neutral" onPress={() => void write('schedules.pause', one.name)} />
            ) : (
              <Button label={one.state === 'paused' ? 'Resume' : 'Enable'} compact style={styles.action} variant="neutral" onPress={() => void write('schedules.resume', one.name)} />
            )}
            <Button label="Past runs" compact style={styles.action} variant="neutral" onPress={() => void act(async () => setRuns({ name: one.name, value: await invoke('schedules.runs', { name: one.name }) }))} />
            <Button label="Delete" compact style={styles.action} variant="quiet-destructive" onPress={() => remove(one.name)} />
          </Row>
          {runs?.name === one.name ? <Answer value={runs.value} /> : null}
        </Card>
      ))}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('title', 'semibold'), color: t.color.cardForeground }, oneRow: { flexWrap: 'nowrap' as const }, action: { flex: 1 } };
}
