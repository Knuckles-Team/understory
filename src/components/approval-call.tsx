/** What runs after an approval, as arbora tells it (UNDERSTORY-SURFACES-R011.1). */
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { ApprovalCall, Payment, PaymentValue } from '@/src/lib/arbora/ops';
import { Button } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

/** So many arguments stand open; the others open with one press. */
const OPEN_ROWS = 4;

const shown = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));
const named = (path: string) => path.replace(/[_.]/g, ' ');

function Fact({ label, value }: { label: string; value: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} selectable>
        {value}
      </Text>
    </View>
  );
}

const PAYS: [keyof Pick<Payment, 'amount' | 'currency' | 'recipient' | 'paid_from'>, string][] = [
  ['amount', 'Amount'],
  ['currency', 'Currency'],
  ['recipient', 'To'],
  ['paid_from', 'From'],
];

/** Every value of a payment. Arbora chooses none of several, and neither does the phone. */
function PaymentFacts({ payment }: { payment: Payment }) {
  const styles = useStyles(makeStyles);
  const said = (values: PaymentValue[]) => (values.length > 0 ? values.map((one) => `"${shown(one.value)}"`).join(' and ') : 'not named');
  const unsure = [...payment.no_number, ...payment.not_read, ...payment.not_assigned];
  return (
    <View style={styles.payment}>
      <Text style={styles.paymentTitle}>This is a payment</Text>
      {PAYS.map(([field, label]) => (
        <Fact key={field} label={label} value={said(payment[field])} />
      ))}
      {unsure.length > 0 ? <Text style={styles.note}>{`Look at these too: ${unsure.map(named).join(', ')}.`}</Text> : null}
    </View>
  );
}

export function ApprovalCallView({ call }: { call: ApprovalCall }) {
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const all = Object.entries(call.arguments ?? {});
  const always = new Set(call.always_open ?? []);
  // Who gets what is never folded away.
  const first = all.filter(([path]) => always.has(path));
  const rest = all.filter(([path]) => !always.has(path));
  const room = Math.max(0, OPEN_ROWS - first.length);
  const rows = [...first, ...(open ? rest : rest.slice(0, room))];
  const folded = all.length - rows.length;
  return (
    <View style={styles.call}>
      {call.payment ? <PaymentFacts payment={call.payment} /> : null}
      {rows.map(([path, value]) => (
        <Fact key={path} label={named(path)} value={shown(value)} />
      ))}
      {folded > 0 ? <Button label={folded === 1 ? 'Show 1 more value' : `Show ${folded} more values`} variant="neutral" onPress={() => setOpen(true)} /> : null}
      {call.note ? <Text style={styles.note}>{call.note}</Text> : null}
    </View>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    call: { gap: t.space[2] },
    fact: { gap: t.space[1] },
    label: { ...t.type('meta'), color: c.mutedForeground },
    value: { ...t.type('body'), color: c.cardForeground },
    note: { ...t.type('ui'), color: c.statusWarning },
    payment: { gap: t.space[2], padding: t.space[3], borderRadius: t.radius.control, backgroundColor: c.statusWarningSurface },
    paymentTitle: { ...t.type('ui', 'semibold'), color: c.foreground },
  };
}
