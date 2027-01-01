import { useCallback, useState } from 'react';
import { Answer } from '@/src/components/operation';
import { Page, useRead } from '@/src/components/page';
import { Chip, ErrorBanner, LoadingState, Row } from '@/src/components/ui';
import { invoke } from '@/src/lib/arbora/call';

const SPANS: [string, number][] = [
  ['Today', 1],
  ['7 days', 7],
  ['30 days', 30],
];

/** What the agents of the person used (UNDERSTORY-SURFACES-R050). */
export default function UsageScreen() {
  const [days, setDays] = useState(7);
  const read = useCallback(
    () => invoke('usage.read', { from_ms: Date.now() - days * 86_400_000, group_by: 'model' }),
    [days],
  );
  const { data, error, loading, reload } = useRead(read);
  return (
    <Page title="Usage">
      <Row>
        {SPANS.map(([label, span]) => (
          <Chip key={label} label={label} selected={days === span} onPress={() => setDays(span)} />
        ))}
      </Row>
      <ErrorBanner error={error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data ? <Answer value={data} /> : null}
    </Page>
  );
}
