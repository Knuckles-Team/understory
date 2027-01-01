import { Text, View } from 'react-native';
import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SignInNotices } from '@/src/components/sign-in-notices';
import { StatusMessage } from '@/src/components/ui';
import { AuthProvider, useAuth } from '@/src/lib/auth/store';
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

  if (problem) return <ConfigProblem problem={problem} />;
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut' && !inSignIn) return <Redirect href="/sign-in" />;
  if (status === 'signedIn' && inSignIn) return <Redirect href="/chat" />;

  const stack = (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.color.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
      <Stack.Screen name="chats" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="task/[id]" options={{ animation: 'slide_from_right' }} />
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
