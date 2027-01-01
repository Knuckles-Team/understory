import { Text } from 'react-native';
import { Page, useRead } from '@/src/components/page';
import { Card, ErrorBanner, Hint, LoadingState } from '@/src/components/ui';
import { invoke } from '@/src/lib/arbora/call';
import { isRecord, rowsOf } from '@/src/lib/arbora/held';
import { useStyles, type Theme } from '@/src/theme';

const readModels = async () => rowsOf(await invoke('models.list', {}));

/** The models of this arbora (UNDERSTORY-SURFACES-R051). */
export default function ModelsScreen() {
  const styles = useStyles(makeStyles);
  const { data, error, loading, reload } = useRead(readModels);
  return (
    <Page title="Models">
      <Hint>Arbora chooses the model of each run. A choice from the phone is not served yet.</Hint>
      <ErrorBanner error={error} onRetry={() => void reload()} />
      {loading ? <LoadingState /> : null}
      {data?.length === 0 ? <Hint>No model is named.</Hint> : null}
      {data?.map((model) => {
        const control = isRecord(model['reasoning']) ? model['reasoning']['values'] : null;
        return (
          <Card key={String(model['id'])}>
            <Text style={styles.name}>{String(model['display_name'] ?? model['id'])}</Text>
            <Hint>
              {[model['provider'], model['default'] ? 'used by default' : null, Array.isArray(control) ? `reasoning: ${control.join(', ')}` : null]
                .filter(Boolean)
                .join(' · ')}
            </Hint>
          </Card>
        );
      })}
    </Page>
  );
}

function makeStyles(t: Theme) {
  return { name: { ...t.type('title', 'semibold'), color: t.color.cardForeground } };
}
