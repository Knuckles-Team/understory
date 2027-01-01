import { Text, View } from 'react-native';
import { Redirect, router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SignInNotices } from '@/src/components/sign-in-notices';
import { StatusMessage } from '@/src/components/ui';
import { AuthProvider, useAuth } from '@/src/lib/auth/store';
import { readOwnerApprovers } from '@/src/lib/arbora/ops';
import { clearPendingPlanetLink, peekPendingPlanetLink, planetRoutePath } from '@/src/lib/planet/link';
import { ConfigError, getDeployment } from '@/src/lib/config';
import { ThemeProvider, useStyles, useTheme, type Theme } from '@/src/theme';

function Splash() {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.splash}>
      <Text style={styles.splashTitle}>Understory</Text>
      <StatusMessage status="loading" label="Loading…" detail="The phone surface of the Arbora ecosystem" />
    </View>
  );
}

/** The build's deployment problem, or null when the configuration is usable. */
function deploymentProblem(): ConfigError | null {
  try {
    getDeployment();
    return null;
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
}

function ConfigProblem({ problem }: { problem: ConfigError }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.splash}>
      <Text style={styles.splashTitle}>Understory</Text>
      <Text style={styles.problemCode}>{problem.code}</Text>
      <StatusMessage status="error" label="This build has no usable deployment." detail={problem.message} />
      <Text style={styles.splashSub}>Rebuild the app with the deployment settings in the README.</Text>
    </View>
  );
}

function Gate() {
  const { status } = useAuth();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const segments = useSegments();
  const inSignIn = segments[0] === 'sign-in';
  const problem = deploymentProblem();
  const wasSignedIn = useRef(false);

  // A sign-out drops the planet link that waits for a sign-in
  // (UNDERSTORY-SURFACES-R030.2): the person presses the button in the
  // browser again. The link waits in memory only; the end of the app drops
  // it with the memory, and the session machine does not change.
  useEffect(() => {
    if (status === 'signedIn') {
      wasSignedIn.current = true;
      return;
    }
    if (status === 'signedOut' && wasSignedIn.current) {
      wasSignedIn.current = false;
      clearPendingPlanetLink();
    }
  }, [status]);

  // The layout opens the owner-approver question after sign-in while the
  // producer answers `unasked` (UNDERSTORY-SURFACES-R041). A caller who
  // may not read the question sees nothing; the read runs once per
  // sign-in, so closing the screen ends the opening for this sign-in and
  // the question comes back at the next one.
  useEffect(() => {
    if (status !== 'signedIn') return;
    let alive = true;
    void (async () => {
      try {
        const offer = await readOwnerApprovers();
        if (!alive) return;
        if (offer && offer.state === 'unasked') {
          router.replace('/owner-approvers');
        }
      } catch {
        // A caller who may not read the question sees nothing.
      }
    })();
    return () => {
      alive = false;
    };
  }, [status]);

  if (problem) return <ConfigProblem problem={problem} />;
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut' && !inSignIn) return <Redirect href="/sign-in" />;
  if (status === 'signedIn' && inSignIn) {
    // After the sign-in the gate opens the planet a link named while the
    // person had no session, instead of Runs. The looking is pure: the
    // planet screen takes the waiting link when it opens.
    const pending = peekPendingPlanetLink();
    return <Redirect href={pending === null ? '/chat' : planetRoutePath(pending)} />;
  }

  const stack = (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.color.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="planet" options={{ animation: 'fade' }} />
      <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
      <Stack.Screen name="owner-approvers" options={{ animation: 'fade' }} />
      <Stack.Screen name="chats" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="task/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="session/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="elevation/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  );

  if (status === 'signedIn') {
    // The served sign-in notices stand above everything else
    // (UNDERSTORY-SURFACES-R042).
    return (
      <View style={styles.gate}>
        <SignInNotices />
        {stack}
      </View>
    );
  }
  return stack;
}

function ThemedStatusBar() {
  const theme = useTheme();
  const background = theme.color.background;
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <ThemedStatusBar />
          <Gate />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function makeStyles(t: Theme) {
  return {
    gate: { flex: 1, backgroundColor: t.color.background },
    splash: {
      flex: 1,
      backgroundColor: t.color.background,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: t.space[2],
      padding: t.space[6],
    },
    splashTitle: { ...t.type('display', 'bold'), color: t.color.foreground },
    splashSub: { ...t.type('ui'), color: t.color.mutedForeground, textAlign: 'center' as const },
    problemCode: { ...t.type('title', 'semibold'), color: t.color.destructive, marginTop: t.space[4] },
  };
}
