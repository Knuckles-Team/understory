import { router, useLocalSearchParams } from 'expo-router';
import { AppState, type AppStateStatus, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import {
  PLANET_LINK_REFUSAL_MESSAGE,
  planetLinkFromValues,
  takePendingPlanetLink,
  type PlanetLink,
} from '@/src/lib/planet/link';
import { ArboraError } from '@/src/lib/arbora/client';
import { PLANET_RETRY_DELAYS_MS, PlanetReader, type PlanetReaderState } from '@/src/lib/planet/reader';
import { planetScreenState, type PlanetScreenError } from '@/src/lib/planet/state';
import { Card, ErrorBanner, MonoText, Screen, ScreenHeader, StatusMessage } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The planet screen (UNDERSTORY-SURFACES-R030.1, R030.6): one world at one
 * place. The screen holds exactly the three values of the link it opened
 * for and never shows an empty planet: a route without valid values shows
 * the refusal instead. For a valid route the screen states what it knows:
 * loading, live, stale, refused, unsupported or gone, from one pure
 * function over the reader and the view state. The way back to the City
 * tab is in every state. The planet view itself is not part of this build —
 * its row is blocked on the kernel release — so the screen says so and
 * draws nothing.
 */

/** What the screen holds of the reading: the first read, the copy, the picture. */
interface ScreenModel {
  opened: boolean;
  firstLoadError: PlanetScreenError | null;
  retryAttempt: number;
  readerState: PlanetReaderState | null;
  picture: { at: number; entryCount: number; brickCount: number } | null;
  /** The clock of the last reading of the reader; the screen is pure at render. */
  nowMs: number;
}

const EMPTY_MODEL: ScreenModel = {
  opened: false,
  firstLoadError: null,
  retryAttempt: 0,
  readerState: null,
  picture: null,
  nowMs: 0,
};

/** The refusal of the first read, as the state function takes it. */
function toScreenError(error: unknown): PlanetScreenError {
  if (error instanceof ArboraError) {
    return error.requestId === undefined
      ? { code: error.code, message: error.message }
      : { code: error.code, message: error.message, requestId: error.requestId };
  }
  return { code: 'ERROR', message: error instanceof Error ? error.message : 'The planet read failed.' };
}

export default function PlanetScreen() {
  const params = useLocalSearchParams<{ world?: string | string[]; body?: string | string[]; at?: string | string[] }>();
  const world = Array.isArray(params.world) ? params.world[0] : params.world;
  const body = Array.isArray(params.body) ? params.body[0] : params.body;
  const at = Array.isArray(params.at) ? params.at[0] : params.at;
  const parsed = planetLinkFromValues(world ?? '', body ?? '', at ?? '');
  const styles = useStyles(makeStyles);
  const opened = parsed.ok;
  const [model, setModel] = useState<ScreenModel>(EMPTY_MODEL);

  // The planet screen takes the waiting link once when it opens
  // (UNDERSTORY-SURFACES-R030.2): the session gate looked at the waiting
  // link after the sign-in, and this taking ends the wait, so a later
  // sign-in opens Runs. The three values ride along: a newer link that
  // opens the same screen takes its waiting link too.
  useEffect(() => {
    if (!opened) return;
    takePendingPlanetLink();
  }, [opened, world, body, at]);

  // The reading of the planet (UNDERSTORY-SURFACES-R030.4, R030.6, R030.7):
  // the screen opens the reader and keeps its state and its last picture.
  // The first read tries again after 5 s, 10 s, 20 s and then every 30 s
  // while the connection is lost; a later lost connection is the reader's
  // own wait. When the app leaves the front the reading and the screen's
  // clock stop and stay stopped until the app returns; closing the screen
  // frees the reader and nothing of the planet stays.
  useEffect(() => {
    if (!parsed.ok || world === undefined || body === undefined) return;
    if (AppState.currentState !== 'active') return;
    const reader = new PlanetReader(world, body);
    let alive = true;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryWaiting = false;
    let attempt = 0;
    let poll: ReturnType<typeof setInterval> | null = null;

    const setPolling = (running: boolean): void => {
      if (running) {
        if (poll !== null) return;
        poll = setInterval(() => {
          if (!alive) return;
          setModel((current) => {
            const readerState = reader.snapshot();
            const healthy = current.opened && readerState.lastError === null && readerState.unknownAtSeq === null;
            const picture = healthy
              ? { at: Date.now(), entryCount: readerState.entryCount, brickCount: readerState.brickCount }
              : current.picture;
            return { ...current, readerState, picture, nowMs: Date.now() };
          });
        }, 1_000);
        return;
      }
      if (poll !== null) {
        clearInterval(poll);
        poll = null;
      }
    };

    const cancelRetry = (): void => {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const scheduleRetry = (): void => {
      if (retryTimer !== null) return;
      retryWaiting = true;
      const delay = PLANET_RETRY_DELAYS_MS[Math.min(attempt, PLANET_RETRY_DELAYS_MS.length - 1)];
      retryTimer = setTimeout(() => {
        retryTimer = null;
        retryWaiting = false;
        attempt += 1;
        reader.close();
        void openPlanet();
      }, delay);
    };

    const openPlanet = async (): Promise<void> => {
      try {
        await reader.open();
        if (!alive) return;
        setModel((current) => ({ ...current, opened: true, firstLoadError: null, retryAttempt: 0 }));
      } catch (error) {
        if (!alive) return;
        const refusal = toScreenError(error);
        setModel((current) => ({ ...current, firstLoadError: refusal, retryAttempt: attempt }));
        if (refusal.code === 'NETWORK_ERROR') scheduleRetry();
      }
    };

    void openPlanet();
    setPolling(true);

    const subscription = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (!alive) return;
      if (next === 'active') {
        reader.setForeground(true);
        setPolling(true);
        if (retryWaiting && retryTimer === null) scheduleRetry();
      } else {
        reader.setForeground(false);
        setPolling(false);
        cancelRetry();
      }
    });

    return () => {
      alive = false;
      subscription.remove();
      cancelRetry();
      setPolling(false);
      reader.close();
    };
  }, [parsed.ok, world, body]);

  // The way back to the City tab is in every state.
  const wayBack = () => {
    router.replace('/(tabs)/city');
  };

  if (!parsed.ok) {
    return (
      <Screen>
        <ScreenHeader title="Planet" subtitle="Not opened" onBack={wayBack} />
        <View style={styles.content}>
          <ErrorBanner error={{ code: parsed.code, message: PLANET_LINK_REFUSAL_MESSAGE }} />
        </View>
      </Screen>
    );
  }

  const state = planetScreenState({
    opened: model.opened,
    firstLoadError: model.firstLoadError,
    retryAttempt: model.retryAttempt,
    reader: model.readerState,
    hasPicture: model.picture !== null,
    pictureAgeMs: model.picture === null ? 0 : model.nowMs - model.picture.at,
  });
  const place = `${parsed.link.world} ${parsed.link.body}`;
  // A screen reader gets the state, the place and the way back as text.
  const summary =
    `${state.label} ${state.detail} World ${parsed.link.world}, body ${parsed.link.body}, ` +
    `place ${parsed.link.at.latitude}, ${parsed.link.at.longitude}, ${parsed.link.at.height} metres. ` +
    'The way back is the City tab.';

  return (
    <Screen>
      <ScreenHeader title="Planet" subtitle={place} onBack={wayBack} />
      <View accessible accessibilityLabel={summary} style={styles.content}>
        {state.state === 'loading' ? <StatusMessage status="loading" label={state.label} detail={state.detail} /> : null}
        {state.state === 'live' ? (
          <>
            <ValuesCard link={parsed.link} />
            <StatusMessage status="success" label={state.label} detail={state.detail} />
          </>
        ) : null}
        {state.state === 'stale' ? (
          <>
            <ValuesCard link={parsed.link} />
            {model.picture === null ? null : (
              <MonoText selectable>
                {`Entries held: ${model.picture.entryCount}. Bricks held: ${model.picture.brickCount}.`}
              </MonoText>
            )}
            <StatusMessage status="stale" label={state.label} detail={state.detail} />
          </>
        ) : null}
        {state.state === 'refused' || state.state === 'unsupported' ? <ErrorBanner error={state.banner} /> : null}
        {state.state === 'gone' ? <StatusMessage status="empty" label={state.label} detail={state.detail} /> : null}
      </View>
    </Screen>
  );
}

/** The three values of the link, held in every state that keeps a picture. */
function ValuesCard({ link }: { link: PlanetLink }) {
  const styles = useStyles(makeStyles);
  return (
    <Card>
      <Text style={styles.label}>World</Text>
      <MonoText selectable>{link.world}</MonoText>
      <Text style={styles.label}>Body</Text>
      <MonoText selectable>{link.body}</MonoText>
      <Text style={styles.label}>Place</Text>
      <MonoText selectable>
        {`${link.at.latitude}°, ${link.at.longitude}°, ${link.at.height} m`}
      </MonoText>
    </Card>
  );
}

function makeStyles(t: Theme) {
  return {
    content: { gap: t.space[3], padding: t.space[4] },
    label: { ...t.type('meta'), color: t.color.mutedForeground, marginBottom: t.space[1] },
  };
}
