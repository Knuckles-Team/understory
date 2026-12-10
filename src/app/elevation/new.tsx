import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { requestElevation, type ElevationScope } from '@/src/lib/arbora/ops';
import { duration } from '@/src/lib/format';
import { Button, Card, ErrorBanner, MonoText, ScreenHeader, SectionTitle } from '@/src/components/ui';
import { colors } from '@/src/theme';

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
      <View style={styles.screen}>
        <ScreenHeader title="Requested" onBack={() => router.back()} />
        <ScrollView contentContainerStyle={styles.content}>
          <Card>
            <Text style={styles.successTitle}>Elevation requested</Text>
            <Text style={styles.successText}>
              Status: {status} · span {duration(Number(spanMinutes) * 60_000)}
            </Text>
            {elevationId ? <MonoText style={styles.monoBlock}>elevation_id: {elevationId}</MonoText> : null}
            {typeof auditRef === 'string' ? <MonoText style={styles.monoBlock}>audit_ref: {auditRef}</MonoText> : null}
            {typeof digest === 'string' ? (
              <MonoText style={styles.monoBlock} selectable>
                digest: {digest}
              </MonoText>
            ) : null}
            <Text style={styles.successHint}>
              An approver sees the exact digest you were given. Approvals are audit-stamped.
            </Text>
          </Card>
          <Button label="Done" onPress={() => router.back()} style={styles.doneBtn} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Request elevation" onBack={() => router.back()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionTitle>Scopes</SectionTitle>
          {scopes.map((scope, index) => (
            <Card key={index} style={styles.scopeCard}>
              <View style={styles.scopeRow}>
                <TextInput
                  style={styles.scopeInput}
                  placeholder="graph name"
                  placeholderTextColor={colors.textDim}
                  value={scope.graph}
                  onChangeText={(text) => updateScope(index, { graph: text })}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.actionToggle}>
                  {(['read', 'write'] as const).map((action) => (
                    <Pressable
                      key={action}
                      onPress={() => updateScope(index, { action })}
                      style={[
                        styles.actionBtn,
                        scope.action === action && styles.actionBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionText,
                          scope.action === action && styles.actionTextActive,
                        ]}
                      >
                        {action}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {scopes.length > 1 ? (
                  <Pressable
                    onPress={() => setScopes((current) => current.filter((_, i) => i !== index))}
                    hitSlop={8}
                  >
                    <Text style={styles.remove}>✕</Text>
                  </Pressable>
                ) : (
                  <View style={styles.removeSlot} />
                )}
              </View>
            </Card>
          ))}
          <Pressable
            onPress={() => setScopes((current) => [...current, { graph: '', action: 'read' }])}
            style={styles.addScope}
          >
            <Text style={styles.addScopeText}>＋ Add scope</Text>
          </Pressable>

          <SectionTitle>Span</SectionTitle>
          <View style={styles.presets}>
            {SPAN_PRESETS_MIN.map((minutes) => (
              <Pressable
                key={minutes}
                onPress={() => setSpanMinutes(String(minutes))}
                style={[styles.presetChip, spanMinutes === String(minutes) && styles.presetChipActive]}
              >
                <Text
                  style={[styles.presetText, spanMinutes === String(minutes) && styles.presetTextActive]}
                >
                  {duration(minutes * 60_000)}
                </Text>
              </Pressable>
            ))}
            <TextInput
              style={styles.spanInput}
              value={spanMinutes}
              onChangeText={setSpanMinutes}
              keyboardType="number-pad"
              placeholder="min"
              placeholderTextColor={colors.textDim}
            />
          </View>

          <SectionTitle>Justification</SectionTitle>
          <Card>
            <TextInput
              style={styles.justificationInput}
              placeholder="Why this elevation is needed…"
              placeholderTextColor={colors.textDim}
              value={justification}
              onChangeText={setJustification}
              multiline
              maxLength={1000}
            />
          </Card>

          <ErrorBanner error={error} />
          <Button
            label="Request elevation"
            onPress={() => void submit()}
            busy={submitting}
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 48 },
  scopeCard: { paddingVertical: 8 },
  scopeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scopeInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
  actionToggle: { flexDirection: 'row', gap: 4 },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  actionBtnActive: { backgroundColor: 'rgba(4,189,136,0.15)', borderColor: colors.accent },
  actionText: { color: colors.textDim, fontSize: 11, fontWeight: '600' },
  actionTextActive: { color: colors.accent },
  remove: { color: colors.textDim, fontSize: 14, paddingHorizontal: 4 },
  removeSlot: { width: 22 },
  addScope: { marginHorizontal: 20, paddingVertical: 6 },
  addScopeText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  presets: { flexDirection: 'row', gap: 8, marginHorizontal: 20, alignItems: 'center', flexWrap: 'wrap' },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  presetChipActive: { backgroundColor: 'rgba(4,189,136,0.15)', borderColor: colors.accent },
  presetText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  presetTextActive: { color: colors.accent },
  spanInput: {
    color: colors.text,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    width: 64,
    textAlign: 'center',
  },
  justificationInput: {
    color: colors.text,
    fontSize: 13,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  submitBtn: { marginHorizontal: 16, marginTop: 18 },
  successTitle: { color: colors.green, fontSize: 16, fontWeight: '700' },
  successText: { color: colors.text, fontSize: 13, marginTop: 6 },
  successHint: { color: colors.textDim, fontSize: 12, marginTop: 10, lineHeight: 17 },
  monoBlock: { marginTop: 8 },
  doneBtn: { marginHorizontal: 16, marginTop: 14 },
});
