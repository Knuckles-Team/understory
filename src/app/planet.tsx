import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { useEffect } from 'react';
import { PLANET_LINK_REFUSAL_MESSAGE, planetLinkFromValues, takePendingPlanetLink } from '@/src/lib/planet/link';
import { Card, ErrorBanner, MonoText, Screen, ScreenHeader, StatusMessage } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The planet screen (UNDERSTORY-SURFACES-R030.1): one world at one place.
 * The screen holds exactly the three values of the link it opened for and
 * never shows an empty planet: a route without valid values shows the
 * refusal instead. The planet view itself is not part of this build — its
 * row is blocked on the kernel release — so the screen says so and draws
 * nothing.
 */
export default function PlanetScreen() {
  const params = useLocalSearchParams<{ world?: string | string[]; body?: string | string[]; at?: string | string[] }>();
  const world = Array.isArray(params.world) ? params.world[0] : params.world;
  const body = Array.isArray(params.body) ? params.body[0] : params.body;
  const at = Array.isArray(params.at) ? params.at[0] : params.at;
  const parsed = planetLinkFromValues(world ?? '', body ?? '', at ?? '');
  const styles = useStyles(makeStyles);
  const opened = parsed.ok;

  // The planet screen takes the waiting link once when it opens
  // (UNDERSTORY-SURFACES-R030.2): the session gate looked at the waiting
  // link after the sign-in, and this taking ends the wait, so a later
  // sign-in opens Runs. The three values ride along: a newer link that
  // opens the same screen takes its waiting link too.
  useEffect(() => {
    if (!opened) return;
    takePendingPlanetLink();
  }, [opened, world, body, at]);

  return (
    <Screen>
      <ScreenHeader
        title="Planet"
        subtitle={parsed.ok ? parsed.link.world : 'Not opened'}
        onBack={() => router.back()}
      />
      {parsed.ok ? (
        <View style={styles.content}>
          <Card>
            <Text style={styles.label}>World</Text>
            <MonoText selectable>{parsed.link.world}</MonoText>
            <Text style={styles.label}>Body</Text>
            <MonoText selectable>{parsed.link.body}</MonoText>
            <Text style={styles.label}>Place</Text>
            <MonoText selectable>
              {`${parsed.link.at.latitude}°, ${parsed.link.at.longitude}°, ${parsed.link.at.height} m`}
            </MonoText>
          </Card>
          <StatusMessage
            status="pending"
            label="The planet view is not connected."
            detail="This build draws no planet. It holds the three values of the link and nothing more."
          />
        </View>
      ) : (
        <View style={styles.content}>
          <ErrorBanner error={{ code: parsed.code, message: PLANET_LINK_REFUSAL_MESSAGE }} />
        </View>
      )}
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    content: { gap: t.space[3], padding: t.space[4] },
    label: { ...t.type('meta'), color: t.color.mutedForeground, marginBottom: t.space[1] },
  };
}
