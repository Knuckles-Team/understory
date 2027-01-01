import { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Page, useRead } from '@/src/components/page';
import { OperationRunner } from '@/src/components/operation';
import { EmptyState, ErrorBanner, LoadingState } from '@/src/components/ui';
import { loadCatalog } from '@/src/lib/arbora/catalog';

export default function OperationScreen() {
  const { op } = useLocalSearchParams<{ op: string }>();
  const read = useCallback(async () => (await loadCatalog()).find((one) => one.id === op) ?? false, [op]);
  const { data, error, loading, reload } = useRead(read);
  return (
    <Page title="Operation">
      <ErrorBanner error={error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data === false ? <EmptyState title="Not available to you." /> : null}
      {data ? <OperationRunner operation={data} /> : null}
    </Page>
  );
}
