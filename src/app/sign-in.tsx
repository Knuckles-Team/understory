import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDeployment } from '@/src/lib/config';
import { createPkcePair, type PkcePair } from '@/src/lib/auth/pkce';
import { getEndpoints, type OidcEndpoints } from '@/src/lib/auth/discovery';
import { buildAuthorizationUrl, classifyNavigation, validateCallback } from '@/src/lib/auth/authorize';
import { useAuth } from '@/src/lib/auth/store';
import { Button, Card } from '@/src/components/ui';
import { colors } from '@/src/theme';

type Phase = 'preparing' | 'loading' | 'signingIn' | 'error';

/**
 * Sign in with the authorization-code flow and PKCE (UNDERSTORY-ACCESS-R002).
 *
 * The registered redirect is a loopback URI, so the login runs in an embedded
 * web view and the callback navigation is intercepted before it loads. The
 * view loads only the identity provider's origin.
 */
export default function SignIn() {
  const { signIn } = useAuth();
  const pkceRef = useRef<PkcePair | null>(null);
  const endpointsRef = useRef<OidcEndpoints | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('preparing');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const phaseRef = useRef<Phase>('preparing');

  // Mirror the phase into a ref for the web view callbacks, outside render.
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [pkce, endpoints] = await Promise.all([createPkcePair(), getEndpoints()]);
        if (!alive) return;
        pkceRef.current = pkce;
        endpointsRef.current = endpoints;
        setAuthUrl(buildAuthorizationUrl(endpoints.authorizationEndpoint, getDeployment(), pkce));
        setPhase('loading');
      } catch (error) {
        if (!alive) return;
        setPhase('error');
        setErrorMsg((error as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const handleCallback = useCallback(
    async (url: string) => {
      const result = validateCallback(url, pkceRef.current);
      const pkce = pkceRef.current;
      if (!result.ok || !pkce) {
        setPhase('error');
        setErrorMsg(result.ok ? 'The sign-in callback failed validation. Please try again.' : result.message);
        return;
      }
      setPhase('signingIn');
      try {
        await signIn(result.code, pkce.verifier);
        // The session gate redirects to /runs once signed in.
      } catch (error) {
        setPhase('error');
        setErrorMsg((error as Error).message);
      }
    },
    [signIn],
  );

  const onShouldStartLoadWithRequest = useCallback(
    (request: WebViewNavigation) => {
      const endpoints = endpointsRef.current;
      if (!endpoints) return false;
      const verdict = classifyNavigation(request.url, getDeployment(), endpoints);
      if (verdict === 'callback') {
        void handleCallback(request.url);
        return false;
      }
      return verdict === 'allow';
    },
    [handleCallback],
  );

  const overlay = phase !== 'loading';

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Sign in to Arbora</Text>
        <Text style={styles.subtitle}>Your organization sign-in · one door to the ecosystem</Text>
        {phase === 'loading' && authUrl ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        {authUrl && !overlay ? (
          <WebView
            key={reloadKey}
            source={{ uri: authUrl }}
            onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
            onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
            onLoadEnd={() => setPhase((p) => (p === 'signingIn' ? p : 'loading'))}
            onError={() => {
              setPhase('error');
              setErrorMsg('The sign-in page could not load. Check your connection.');
            }}
            onHttpError={({ nativeEvent }) => {
              if (nativeEvent.statusCode >= 400 && phaseRef.current !== 'signingIn') {
                setPhase('error');
                setErrorMsg(`The identity provider responded with HTTP ${nativeEvent.statusCode}.`);
              }
            }}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            setSupportMultipleWindows={false}
            startInLoadingState
            renderLoading={() => (
              <View style={styles.center}>
                <ActivityIndicator color={colors.accent} />
              </View>
            )}
            style={styles.webview}
          />
        ) : null}

        {phase === 'preparing' ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.centerText}>Preparing secure sign-in…</Text>
          </View>
        ) : null}

        {phase === 'signingIn' ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.centerText}>Completing sign-in…</Text>
          </View>
        ) : null}

        {phase === 'error' ? (
          <View style={styles.center}>
            <Card style={styles.errorCard}>
              <Text style={styles.errorTitle}>Sign-in failed</Text>
              <Text style={styles.errorText}>{errorMsg}</Text>
              <Button
                label="Try again"
                onPress={() => {
                  setPhase('preparing');
                  setReloadKey((k) => k + 1);
                }}
              />
            </Card>
          </View>
        ) : null}

        {phase === 'loading' && !authUrl ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Your credentials stay with your identity provider. Understory receives a short-lived token it stores
          in secure storage and presents to Arbora.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 4 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: colors.textDim, fontSize: 12 },
  progressTrack: {
    height: 3,
    backgroundColor: colors.cardStrong,
    borderRadius: 2,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressFill: { height: 3, backgroundColor: colors.accent },
  body: { flex: 1 },
  webview: { flex: 1, backgroundColor: colors.bg },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  centerText: { color: colors.textDim, fontSize: 13 },
  errorCard: { marginHorizontal: 24, gap: 10, backgroundColor: colors.bgAlt },
  errorTitle: { color: colors.red, fontSize: 15, fontWeight: '700' },
  errorText: { color: colors.text, fontSize: 13, lineHeight: 19 },
  footer: { padding: 16 },
  footerText: { color: colors.textDim, fontSize: 11, lineHeight: 16, textAlign: 'center' },
});
