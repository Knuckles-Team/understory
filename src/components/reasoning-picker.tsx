import { Text, View } from 'react-native';
import type { ArboraError } from '@/src/lib/arbora/client';
import { Button, Chip, ErrorBanner } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/**
 * The reasoning control of one model, as `models.list` serves it
 * (ARBORA-OPS-R878.1 — a waiting row: the field names are the client's
 * reading of the pinned schema and turn red when arbora pins its own).
 * A model without the control has unknown controls.
 */
export interface ReasoningControl {
  form: string;
  values: string[];
  default: string | null;
}

export interface ReasoningModel {
  id: string;
  display_name: string;
  reasoning: ReasoningControl | null;
}

/** One attempt of the answer with its three settings (ARBORA-OPS-R930.3). */
export interface ReasoningAttempt {
  asked: string | null;
  chosen: string | null;
  used: string | null;
  reason?: string | null;
}

/**
 * The reasoning choice of one model (UNDERSTORY-SURFACES-R025): free
 * choice plus the values the served list holds, as `models.list` serves
 * them. The client holds no list of values: a model without a served
 * control shows unknown controls and offers free choice only. Free choice
 * sends no wish, because without a wish the choice is free
 * (ARBORA-OPS-R930.1); every other chip sends its served value unchanged,
 * so the control offers only values that the served list holds.
 */
export function ReasoningPicker({
  model,
  value,
  onChange,
  disabled = false,
}: {
  model: ReasoningModel;
  value: string | null;
  onChange: (wish: string | null) => void;
  disabled?: boolean;
}) {
  const styles = useStyles(makeStyles);
  const served = model.reasoning?.values ?? [];
  return (
    <View style={styles.picker}>
      <View style={styles.chips}>
        <Chip
          label="Free choice"
          selected={value === null}
          onPress={() => {
            if (!disabled) onChange(null);
          }}
        />
        {served.map((servedValue) => (
          <Chip
            key={servedValue}
            label={servedValue}
            selected={value === servedValue}
            onPress={() => {
              if (!disabled) onChange(servedValue);
            }}
          />
        ))}
      </View>
      {model.reasoning ? null : (
        <Text style={styles.note}>This model serves no reasoning controls; the choice stays free.</Text>
      )}
    </View>
  );
}

/**
 * The reasoning of one answer (UNDERSTORY-SURFACES-R025): the setting
 * that was used, said when it differs from the wish or when the answer
 * took more than one attempt, and a refusal shown with its code and the
 * allowed values the producer names — the client adds no code. What the
 * model did not report is shown as not known. A person can ask for
 * another try.
 */
export function ReasoningAnswer({
  wish,
  attempts,
  refusal,
  onRetry,
}: {
  wish: string | null;
  attempts: ReasoningAttempt[];
  refusal?: ArboraError;
  onRetry?: () => void;
}) {
  const styles = useStyles(makeStyles);
  const last = attempts[attempts.length - 1];
  const used = last?.used ?? null;
  const differs = used !== null && wish !== null && used !== wish;
  return (
    <View style={styles.answer}>
      <Text style={styles.line}>{`Used: ${used ?? 'not known'}`}</Text>
      {differs ? (
        <Text style={styles.line}>{`The answer used ${used} instead of the wished ${wish}.`}</Text>
      ) : null}
      {attempts.length > 1 ? (
        <Text style={styles.line}>{`The answer took ${attempts.length} attempts.`}</Text>
      ) : null}
      {refusal ? <ErrorBanner error={refusal} /> : null}
      {onRetry ? (
        <Button label="Ask for another try" icon="refresh-cw" variant="neutral" onPress={onRetry} />
      ) : null}
    </View>
  );
}

function makeStyles(t: Theme) {
  return {
    picker: { gap: t.space[2] },
    chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: t.space[2] },
    note: { ...t.type('meta'), color: t.color.mutedForeground },
    answer: { gap: t.space[1] },
    line: { ...t.type('meta'), color: t.color.mutedForeground },
  };
}
