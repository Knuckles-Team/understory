import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { CityView, type CityViewHandle, type StopReason } from '@/modules/city-view';
import { EmptyState, IconButton, Screen, ScreenHeader, SettingsButton } from '@/src/components/ui';
import { HOST_SCRIPT, answerCity, type Confirm } from '@/src/lib/city/host';
import { shouldStartLoad } from '@/src/lib/planet/page';
import { operationWords } from '@/src/lib/words';
import { useStyles, type Theme } from '@/src/theme';

/** A change in the city that arbora holds back is the person's to confirm. */
const confirm: Confirm = (op, params) =>
  new Promise((resolve) => {
    const values = Object.entries(params)
      .map(([name, value]) => `${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
      .join('\n');
    Alert.alert(
      operationWords(op),
      values.slice(0, 600),
      [
        { text: 'No', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Do it', onPress: () => resolve(true) },
      ],
      { onDismiss: () => resolve(false) },
    );
  });

const STOPPED: Record<StopReason, { title: string; hint: string }> = {
  old: { title: 'The city needs a newer web view', hint: 'Update "Android System WebView" in the Play Store.' },
  memory: { title: 'The phone needed the memory and closed the city', hint: 'Press the arrow above to open it again.' },
};

/** The bundled city, with arbora as its only door (UNDERSTORY-SURFACES-R008.2). */
export default function CityScreen() {
  const styles = useStyles(makeStyles);
  const view = useRef<CityViewHandle>(null);
  const [turn, setTurn] = useState(0);
  const [stopped, setStopped] = useState<StopReason | null>(null);
  const again = () => {
    setStopped(null);
    setTurn((last) => last + 1);
  };
  const onAsked = useCallback(async (message: string) => {
    const answer = await answerCity(message, confirm);
    if (answer) await view.current?.answer(answer);
  }, []);
  return (
    <Screen fill>
      <ScreenHeader
        title="City"
        subtitle="What you run, as a living city"
        right={
          <>
            <IconButton icon="refresh-cw" label="Build the city again" onPress={again} />
            <IconButton icon="layout" label="Evidence and markets" onPress={() => router.push('/pages')} />
            <SettingsButton />
          </>
        }
      />
      {stopped ? (
        <EmptyState title={STOPPED[stopped].title} hint={STOPPED[stopped].hint} />
      ) : (
        <CityView
          key={turn}
          ref={view}
          style={styles.page}
          hostScript={HOST_SCRIPT}
          onAsked={({ nativeEvent }) => void onAsked(nativeEvent.message)}
          onLink={({ nativeEvent }) => void shouldStartLoad(nativeEvent.url)}
          onStopped={({ nativeEvent }) => setStopped(nativeEvent.reason)}
        />
      )}
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return { page: { flex: 1, backgroundColor: t.color.background } };
}
