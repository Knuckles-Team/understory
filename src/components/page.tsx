import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Screen, ScreenHeader } from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

export function useWide(): boolean {
  const theme = useTheme();
  return useWindowDimensions().width >= theme.layout.wide;
}

/**
 * One stacked page: one column on the phone, two on the wide inner display
 * (the children are the cards).
 */
export function Page({ title, subtitle, children, aside }: { title: string; subtitle?: string; children: ReactNode; aside?: ReactNode }) {
  const styles = useStyles(makeStyles);
  const wide = useWide();
  return (
    <Screen>
      <ScreenHeader title={title} subtitle={subtitle} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={wide ? styles.columns : styles.column}>
          {aside ? <View style={wide ? styles.half : styles.column}>{aside}</View> : null}
          <View style={wide && aside ? styles.half : styles.column}>{children}</View>
        </View>
      </ScrollView>
    </Screen>
  );
}

/** One read of a page, with its refusal and a way to read again. */
export function useRead<T>(read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    try {
      setData(await read());
      setError(null);
    } catch (refusal) {
      setError(refusal);
    } finally {
      setLoading(false);
    }
  }, [read]);
  useEffect(() => {
    void (async () => reload())();
  }, [reload]);
  return { data, error, loading, reload };
}

function makeStyles(t: Theme) {
  return {
    content: { padding: t.space[3], paddingBottom: t.space[8] * 2 },
    columns: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: t.space[4] },
    column: { gap: t.space[3] },
    half: { flex: 1, gap: t.space[3] },
  };
}
