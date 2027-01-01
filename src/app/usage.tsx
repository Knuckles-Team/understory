import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Page, useRead } from '@/src/components/page';
import { Card, Chip, ErrorBanner, Hint, LoadingState, Row } from '@/src/components/ui';
import { invoke } from '@/src/lib/arbora/call';
import { isRecord, rowsOf, unwrap } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

const SPANS: [string, number][] = [
  ['Today', 1],
  ['7 days', 7],
  ['30 days', 30],
];

/** Each value in words: "182,400 tokens", "41 runs"; a name stands as it is. */
export function usageLines(value: unknown, key = ''): string[] {
  if (typeof value === 'number') {
    const words = key.replace(/_/g, ' ');
    return [`${value.toLocaleString('en-US')} ${value === 1 ? words.replace(/s$/, '') : words}`];
  }
  if (typeof value === 'string') return [value];
  return isRecord(value) ? Object.entries(value).flatMap(([name, one]) => usageLines(one, name)) : [];
}

/** What the agents of the person used (UNDERSTORY-SURFACES-R050). */
export default function UsageScreen() {
  const [days, setDays] = useState(7);
  const read = useCallback(
    () => invoke('usage.read', { from_ms: Date.now() - days * 86_400_000, group_by: 'model' }),
    [days],
  );
  const { data, error, loading, reload } = useRead(read);
  const styles = useStyles(makeStyles);
  const rows = rowsOf(data);
  const shown = (rows.length > 0 ? rows : [unwrap(data)]).map((row) => usageLines(row)).filter((lines) => lines.length > 0);
  return (
    <Page title="Usage">
      <Row>
        {SPANS.map(([label, span]) => (
          <Chip key={label} label={label} selected={days === span} onPress={() => setDays(span)} />
        ))}
      </Row>
      <ErrorBanner error={error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data && shown.length === 0 ? <Hint>Nothing was used.</Hint> : null}
      {data
        ? shown.map(([first, ...rest], index) => (
            <Card key={index}>
              <Text style={styles.first}>{first}</Text>
              {rest.map((line) => (
                <Hint key={line}>{line}</Hint>
              ))}
            </Card>
          ))
        : null}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { first: { ...t.type('title', 'semibold'), color: t.color.cardForeground } };
}
