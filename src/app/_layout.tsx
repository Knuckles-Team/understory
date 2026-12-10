import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/src/lib/auth/store';
import { ConfigError, getDeployment } from '@/src/lib/config';
import { colors } from '@/src/theme';

function Splash() {
  return (
    <View style={styles.splash}>
      <Text style={styles.splashTitle}>Understory</Text>
      <Text style={styles.splashSub}>the mobile surface for the Arbora ecosystem</Text>
      <ActivityIndicator color={colors.accent} style={styles.splashSpinner} />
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
  return (
    <View style={styles.splash}>
      <Text style={styles.splashTitle}>Understory</Text>
      <Text style={styles.problemCode}>{problem.code}</Text>
      <Text style={styles.problemText}>{problem.message}</Text>
      <Text style={styles.splashSub}>Rebuild the app with the deployment settings in the README.</Text>
    </View>
  );
}

function Gate() {
  const { status } = useAuth();
  const segments = useSegments();
  const inSignIn = segments[0] === 'sign-in';
  const problem = deploymentProblem();

  if (problem) return <ConfigProblem problem={problem} />;
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut' && !inSignIn) return <Redirect href="/sign-in" />;
  if (status === 'signedIn' && inSignIn) return <Redirect href="/runs" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
      <Stack.Screen name="settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="task/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="elevation/new"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  splashTitle: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: 0.5 },
  splashSub: { color: colors.textDim, fontSize: 13 },
  splashSpinner: { marginTop: 24 },
  problemCode: { color: colors.red, fontSize: 15, fontWeight: '700', marginTop: 16 },
  problemText: { color: colors.text, fontSize: 13, textAlign: 'center', paddingHorizontal: 32 },
});
