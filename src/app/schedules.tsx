import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import { Answer } from '@/src/components/operation';
import { Page, useRead } from '@/src/components/page';
import { Button, Card, ErrorBanner, FieldLabel, Hint, LoadingState, Row, SectionTitle, TextField } from '@/src/components/ui';
import { invoke, invokeConfirmed } from '@/src/lib/arbora/call';
import { isRecord, unwrap, type Row as Entry } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

const DAY = 86_400_000;

/** The calendar of the coming two weeks and the past runs' log. */
const readCalendar = async () => {
  const now = Date.now();
  const value = unwrap(
    await invoke('schedule.tasks.read', { from: new Date(now - DAY).toISOString(), to: new Date(now + 14 * DAY).toISOString() }),
  );
  const record = (isRecord(value) ? value : {}) as { entries?: Entry[] };
  return record.entries ?? [];
};

const nameOf = (entry: Entry) => String(entry['name'] ?? entry['schedule_id'] ?? entry['schedule'] ?? '');

/** Schedules: see what comes, pause, resume, delete, past runs (UNDERSTORY-SURFACES-R049). */
export default function SchedulesScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readCalendar);
  const [name, setName] = useState('');
  const [runs, setRuns] = useState<unknown>(null);
  const [said, setSaid] = useState('');
  const [refusal, setRefusal] = useState<unknown>(null);

  const act = async (work: () => Promise<void>) => {
    setRefusal(null);
    setSaid('');
    try {
      await work();
    } catch (err) {
      setRefusal(err);
    }
  };

  const write = (op: string, done: string) =>
    act(async () => {
      await invokeConfirmed(op, { name: name.trim() }, Crypto.randomUUID());
      setSaid(done);
      await reload();
    });

  const remove = () =>
    Alert.alert('Delete this schedule', `${name.trim()} does not run again.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void write('schedules.delete', 'Deleted.') },
    ]);

  const off = !name.trim();
  const names = [...new Set((data ?? []).map(nameOf).filter(Boolean))];

  return (
    <Page
      title="Schedules"
      aside={
        <Card>
          <FieldLabel>Name of the schedule</FieldLabel>
          <TextField accessibilityLabel="Name of the schedule" value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} />
          <Row style={styles.wrap}>
            <Button label="Pause" variant="neutral" disabled={off} onPress={() => void write('schedules.pause', 'Paused.')} />
            <Button label="Resume" variant="neutral" disabled={off} onPress={() => void write('schedules.resume', 'Resumed.')} />
            <Button label="Past runs" variant="neutral" disabled={off} onPress={() => void act(async () => setRuns(await invoke('schedules.runs', { name: name.trim() })))} />
            <Button label="Delete" variant="destructive" disabled={off} onPress={remove} />
          </Row>
          {said ? <Hint>{said}</Hint> : null}
          <Button label="New schedule" icon="plus" onPress={() => router.push('/everything/schedules.create')} />
          <Button label="Change a schedule" variant="neutral" onPress={() => router.push('/everything/schedules.update')} />
        </Card>
      }
    >
      <ErrorBanner error={refusal ?? error} onRetry={() => void reload()} />
      {runs ? <Answer value={runs} /> : null}
      <SectionTitle>Coming and recent</SectionTitle>
      {loading ? <LoadingState /> : null}
      {data && names.length === 0 ? <Hint>Nothing is scheduled in the next two weeks.</Hint> : null}
      {names.map((one) => (
        <Card key={one}>
          <Text style={styles.text}>{one}</Text>
          <Button label="Choose" variant="neutral" onPress={() => setName(one)} />
        </Card>
      ))}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('ui'), color: t.color.cardForeground }, wrap: { flexWrap: 'wrap' as const } };
}
