import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { requestElevation, type ElevationScope } from '@/src/lib/arbora/ops';
import { duration } from '@/src/lib/format';
import {
  Button,
  Card,
  Chip,
  ErrorBanner,
  Hint,
  IconButton,
  MonoText,
  Screen,
  ScreenHeader,
  SectionTitle,
  TextField,
} from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

const SPAN_PRESETS_MIN = [15, 60, 240, 480];

export default function NewElevation() {
  const [scopes, setScopes] = useState<ElevationScope[]>([{ graph: '', action: 'read' }]);
  const [spanMinutes, setSpanMinutes] = useState('60');
  const [justification, setJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null);

  const updateScope = (index: number, patch: Partial<ElevationScope>) => {
    setScopes((current) => current.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const submit = async () => {
    const cleanScopes = scopes.filter((s) => s.graph.trim().length > 0);
    const minutes = Number(spanMinutes);
    if (cleanScopes.length === 0) {
      setError(new Error('Add at least one scope (graph name) before requesting.'));
      return;
    }
    if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 1440) {
      setError(new Error('Span must be between 1 minute and 24 hours.'));
      return;
    }
    if (justification.trim().length === 0) {
      setError(new Error('A justification is required — the approver sees it.'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await requestElevation({
        scopes: cleanScopes,
        spanMs: Math.round(minutes * 60_000),
        justification: justification.trim(),
      });
      setReceipt((result ?? {}) as Record<string, unknown>);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const styles = useStyles(makeStyles);

  if (receipt) {
    const elevationId =
      typeof receipt['elevation_id'] === 'string' ? (receipt['elevation_id'] as string) : '';
    const status = typeof receipt['status'] === 'string' ? (receipt['status'] as string) : 'submitted';
    const auditRef =
      receipt['receipt'] && typeof receipt['receipt'] === 'object'
        ? (receipt['receipt'] as Record<string, unknown>)['audit_ref']
        : receipt['audit_ref'];
    const digest =
      receipt['receipt'] && typeof receipt['receipt'] === 'object'
        ? (receipt['receipt'] as Record<string, unknown>)['request_digest']
        : receipt['request_digest'];
    return (
      <Screen>
        <ScreenHeader title="Requested" onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.content}>
          <Card>
            <Text style={styles.successTitle} accessibilityLiveRegion="polite">
              Succeeded. Elevation requested
            </Text>
            <Text style={styles.successText}>
              Status: {status} · span {duration(Number(spanMinutes) * 60_000)}
            </Text>
            {elevationId ? <MonoText>elevation_id: {elevationId}</MonoText> : null}
            {typeof auditRef === 'string' ? <MonoText>audit_ref: {auditRef}</MonoText> : null}
            {typeof digest === 'string' ? <MonoText selectable>digest: {digest}</MonoText> : null}
            <Hint>An approver sees the exact digest you were given. Approvals are audit-stamped.</Hint>
          </Card>
          <Button label="Done" onPress={() => router.back()} style={styles.wideBtn} />
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Request elevation" onBack={() => router.back()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionTitle>Scopes</SectionTitle>
          {scopes.map((scope, index) => (
            <Card key={index}>
              <TextField
                placeholder="graph name"
                accessibilityLabel={`Scope ${index + 1} graph`}
                value={scope.graph}
                onChangeText={(text) => updateScope(index, { graph: text })}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.scopeRow} accessibilityRole="radiogroup">
                {(['read', 'write'] as const).map((action) => (
                  <Chip key={action} label={action} selected={scope.action === action} onPress={() => updateScope(index, { action })} />
                ))}
                <View style={styles.spacer} />
                {scopes.length > 1 ? (
                  <IconButton icon="x" label={`Remove scope ${index + 1}`} onPress={() => setScopes((current) => current.filter((_, i) => i !== index))} />
                ) : null}
              </View>
            </Card>
          ))}
          <Button
            label="Add scope"
            icon="plus"
            variant="neutral"
            onPress={() => setScopes((current) => [...current, { graph: '', action: 'read' }])}
            style={styles.addScope}
          />

          <SectionTitle>Span</SectionTitle>
          <View style={styles.presets} accessibilityRole="radiogroup">
            {SPAN_PRESETS_MIN.map((minutes) => (
              <Chip
                key={minutes}
                label={duration(minutes * 60_000)}
                selected={spanMinutes === String(minutes)}
                onPress={() => setSpanMinutes(String(minutes))}
              />
            ))}
            <TextField
              style={styles.spanInput}
              value={spanMinutes}
              onChangeText={setSpanMinutes}
              keyboardType="number-pad"
              placeholder="min"
              accessibilityLabel="Span in minutes"
            />
          </View>

          <SectionTitle>Justification</SectionTitle>
          <Card>
            <TextField
              placeholder="Why this elevation is needed…"
              accessibilityLabel="Justification"
              value={justification}
              onChangeText={setJustification}
              multiline
              maxLength={1000}
            />
          </Card>

          <ErrorBanner error={error} />
          <Button label="Request elevation" onPress={() => void submit()} busy={submitting} style={styles.wideBtn} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function makeStyles(t: Theme) {
  return {
    flex: { flex: 1 },
    content: { paddingBottom: t.space[8] * 1.5 },
    scopeRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[2] },
    spacer: { flex: 1 },
    addScope: { alignSelf: 'flex-start' as const, marginHorizontal: t.space[4] },
    presets: {
      flexDirection: 'row' as const,
      gap: t.space[2],
      marginHorizontal: t.space[4],
      alignItems: 'center' as const,
      flexWrap: 'wrap' as const,
    },
    spanInput: { width: 72, textAlign: 'center' as const },
    wideBtn: { marginHorizontal: t.space[4], marginTop: t.space[4] },
    successTitle: { ...t.type('title', 'semibold'), color: t.color.statusSuccess },
    successText: { ...t.type('body'), color: t.color.cardForeground },
  };
}
