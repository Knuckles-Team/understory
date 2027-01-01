import { useCallback } from 'react';
import { Text } from 'react-native';
import { useRead } from '@/src/components/page';
import { Card, ErrorBanner, Hint, SectionTitle } from '@/src/components/ui';
import { invoke } from '@/src/lib/arbora/call';
import { isRecord, unwrap } from '@/src/lib/arbora/held';
import { operationWords } from '@/src/lib/words';
import { useStyles, type Theme } from '@/src/theme';

interface Step {
  text: string;
  status: string;
}

const STEPS: Record<string, string> = { pending: 'to do', in_progress: 'at work', done: 'done' };

interface Call {
  name?: string;
  op?: string;
  server?: string;
  tool?: string;
  outcome?: string;
  error_code?: string;
}

/** The tool calls and the plan of one run, also how far a failed one got (UNDERSTORY-SURFACES-R052). */
export function RunDetails({ runId }: { runId: string }) {
  const styles = useStyles(makeStyles);
  const readCalls = useCallback(async () => {
    const value = unwrap(await invoke('runs.calls', { run_id: runId }));
    return isRecord(value) && Array.isArray(value['calls']) ? (value['calls'] as Call[]) : [];
  }, [runId]);
  const readPlan = useCallback(async () => unwrap(await invoke('runs.current_plan', { run_id: runId })), [runId]);
  const calls = useRead(readCalls);
  const plan = useRead(readPlan);
  // The plan of a run that is at work: its steps in the order of the agent.
  const snapshot = isRecord(plan.data) ? plan.data['snapshot'] : null;
  const steps = isRecord(snapshot) && Array.isArray(snapshot['items']) ? (snapshot['items'] as Step[]) : [];
  return (
    <>
      {steps.length > 0 ? (
        <>
          <SectionTitle>Plan</SectionTitle>
          <Card>
            {steps.map((step, index) => (
              <Text key={index} style={styles.text} selectable>{`${index + 1}. ${step.text} (${STEPS[step.status] ?? step.status})`}</Text>
            ))}
          </Card>
        </>
      ) : null}
      <SectionTitle>Tool calls</SectionTitle>
      <ErrorBanner error={calls.error} onRetry={() => void calls.reload()} />
      {calls.data?.length === 0 ? <Hint>No call is recorded.</Hint> : null}
      {calls.data?.map((call, index) => (
        <Card key={index}>
          <Text style={styles.text}>{call.op ? operationWords(call.op) : [call.server, call.tool ?? call.name].filter(Boolean).join(': ')}</Text>
          <Hint>{[call.outcome?.replace(/_/g, ' '), call.error_code].filter(Boolean).join(' · ')}</Hint>
        </Card>
      ))}
    </>
  );
}

function makeStyles(t: Theme) {
  return { text: { ...t.type('ui'), color: t.color.cardForeground } };
}
