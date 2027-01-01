import * as Crypto from 'expo-crypto';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { noteRecent, pageFor, type Field, type Operation } from '@/src/lib/arbora/catalog';
import { cursorOf, isRecord, submit, unwrap, type Held } from '@/src/lib/arbora/held';
import { operationWords } from '@/src/lib/words';
import { Button, Card, Chip, ErrorBanner, FieldLabel, Hint, MonoText, Row, SectionTitle, TextField } from '@/src/components/ui';
import { useStyles, type Theme } from '@/src/theme';

type Values = Record<string, unknown>;

/** The fields of the person as the call sends them; an empty one is left out. */
export function paramsOf(fields: Field[], values: Values, path = ''): Values {
  const out: Values = {};
  for (const one of fields) {
    const key = `${path}${one.name}`;
    const typed = values[key];
    if (one.kind === 'group') {
      const inner = paramsOf(one.fields ?? [], values, `${key}.`);
      if (Object.keys(inner).length > 0 || one.required) out[one.name] = inner;
    } else if (typed === undefined || typed === '') {
      continue;
    } else if (one.kind === 'flag' || one.kind === 'choice') {
      out[one.name] = typed;
    } else if (one.kind === 'number') {
      const number = Number(typed);
      if (Number.isNaN(number)) throw new Error(`${one.name} is not a number.`);
      out[one.name] = number;
    } else if (one.kind === 'list') {
      const items = String(typed).split('\n').map((line) => line.trim()).filter(Boolean);
      out[one.name] = one.itemNumber ? items.map(Number) : items;
    } else if (one.kind === 'json') {
      try {
        out[one.name] = JSON.parse(String(typed));
      } catch {
        // A plain word stands for itself where arbora takes a text too.
        out[one.name] = String(typed);
      }
    } else {
      out[one.name] = String(typed);
    }
  }
  return out;
}

function FieldInput({ field, path, values, set }: { field: Field; path: string; values: Values; set: (key: string, value: unknown) => void }) {
  const styles = useStyles(makeStyles);
  const key = `${path}${field.name}`;
  const label = `${field.name.replace(/_/g, ' ')}${field.required ? ' *' : ''}`;
  if (field.kind === 'group') {
    return (
      <View style={styles.group}>
        <FieldLabel>{label}</FieldLabel>
        {field.fields?.map((inner) => <FieldInput key={inner.name} field={inner} path={`${key}.`} values={values} set={set} />)}
      </View>
    );
  }
  const choices = field.kind === 'flag' ? ['yes', 'no'] : field.choices;
  const chosen = field.kind === 'flag' ? (values[key] === true ? 'yes' : values[key] === false ? 'no' : '') : values[key];
  return (
    <View>
      <FieldLabel>{label}</FieldLabel>
      {choices ? (
        <Row style={styles.wrap}>
          {choices.map((choice) => (
            <Chip
              key={choice}
              label={choice}
              selected={chosen === choice}
              onPress={() => set(key, chosen === choice ? undefined : field.kind === 'flag' ? choice === 'yes' : choice)}
            />
          ))}
        </Row>
      ) : (
        <TextField
          accessibilityLabel={label}
          value={String(values[key] ?? '')}
          onChangeText={(text) => set(key, text)}
          secureTextEntry={field.secret}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={field.maxLength}
          keyboardType={field.kind === 'number' ? 'numbers-and-punctuation' : 'default'}
          multiline={field.kind === 'list' || field.kind === 'json'}
          placeholder={
            field.kind === 'date' ? '2026-01-31' : field.kind === 'list' ? 'One per line' : field.kind === 'json' ? 'JSON' : field.initial !== undefined ? JSON.stringify(field.initial) : ''
          }
        />
      )}
      {field.hint ? <Hint>{field.hint}</Hint> : null}
    </View>
  );
}

function shown(value: unknown): string {
  if (value === null || value === undefined) return '–';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function Fields({ value }: { value: unknown }) {
  const styles = useStyles(makeStyles);
  if (!isRecord(value)) return <Text style={styles.text} selectable>{shown(value)}</Text>;
  return (
    <View>
      {Object.entries(value).map(([key, one]) => (
        <Text key={key} style={styles.text} selectable>
          <Text style={styles.key}>{key.replace(/_/g, ' ')}: </Text>
          {shown(one)}
        </Text>
      ))}
    </View>
  );
}

/** A list as rows, an object as fields, text as text; the raw form on demand. */
export function Answer({ value }: { value: unknown }) {
  const [raw, setRaw] = useState(false);
  const body = unwrap(value);
  const list = Array.isArray(body) ? body : isRecord(body) ? Object.values(body).find(Array.isArray) : undefined;
  const rest = isRecord(body) ? Object.fromEntries(Object.entries(body).filter(([key, one]) => one !== list && key !== 'next_cursor')) : null;
  return (
    <>
      <SectionTitle>Answer</SectionTitle>
      {raw ? (
        <Card><MonoText selectable>{JSON.stringify(value, null, 2)}</MonoText></Card>
      ) : list ? (
        <>
          {rest && Object.keys(rest).length > 0 ? <Card><Fields value={rest} /></Card> : null}
          {list.length === 0 ? <Hint>Nothing here.</Hint> : null}
          {list.slice(0, 100).map((row, index) => <Card key={index}><Fields value={row} /></Card>)}
          {list.length > 100 ? <Hint>{`${list.length - 100} more rows stand in the raw form.`}</Hint> : null}
        </>
      ) : (
        <Card><Fields value={body} /></Card>
      )}
      <Button label={raw ? 'Plain form' : 'Raw form'} variant="neutral" onPress={() => setRaw(!raw)} />
    </>
  );
}

/** One operation from arbora's description: its fields, its run and its answer. */
export function OperationRunner({ operation, onDone }: { operation: Operation; onDone?: () => void }) {
  const styles = useStyles(makeStyles);
  const [values, setValues] = useState<Values>({});
  const [optional, setOptional] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [answer, setAnswer] = useState<{ value: unknown; params: Values } | null>(null);
  // One key per intent: the same fields sent again keep it.
  const intent = useRef<string | null>(null);

  const set = (key: string, value: unknown) => {
    intent.current = null;
    setHeld(null);
    setValues((old) => ({ ...old, [key]: value }));
  };

  const done = (value: unknown, params: Values) => {
    intent.current = null;
    setHeld(null);
    setAnswer({ value, params });
    // A typed secret is not kept.
    setValues((old) => Object.fromEntries(Object.entries(old).filter(([key]) => !operation.fields.some((f) => f.secret && f.name === key))));
    void noteRecent(operation.id);
    onDone?.();
  };

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (refusal) {
      setError(refusal);
    } finally {
      setBusy(false);
    }
  };

  const run = (extra: Values = {}) =>
    act(async () => {
      const params = { ...paramsOf(operation.fields, values), ...extra };
      intent.current ??= Crypto.randomUUID();
      const outcome = await submit(operation.id, params, intent.current);
      if ('held' in outcome) setHeld(outcome.held);
      else done(outcome.result, params);
    });

  const page = pageFor(operation.id);
  const next = answer && operation.fields.some((f) => f.name === 'cursor') ? cursorOf(answer.value) : null;
  const visible = operation.fields.filter((f) => f.required || optional);
  const folded = operation.fields.length - operation.fields.filter((f) => f.required).length;

  return (
    <>
      <Card>
        <Text style={styles.title}>{operationWords(operation.id)}</Text>
        <Hint>{operation.title}</Hint>
        {page ? <Button label="Open its page" icon="arrow-right" onPress={() => router.push(page as Href)} /> : null}
        {page ? null : visible.map((f) => <FieldInput key={f.name} field={f} path="" values={values} set={set} />)}
        {!page && folded > 0 ? (
          <Button label={optional ? 'Fewer fields' : `More fields (${folded})`} variant="neutral" onPress={() => setOptional(!optional)} />
        ) : null}
        {page || held ? null : <Button label="Run" icon="play" busy={busy} onPress={() => void run()} />}
      </Card>
      {held ? (
        <Card>
          <Text style={styles.title}>Arbora asks before it does this</Text>
          <Fields value={held.plan} />
          <Row>
            <Button label="Yes, do it" busy={busy} onPress={() => void act(async () => done(await held.confirm(), paramsOf(operation.fields, values)))} />
            <Button label="Not now" variant="neutral" onPress={() => { intent.current = null; setHeld(null); }} />
          </Row>
        </Card>
      ) : null}
      <ErrorBanner error={error} />
      {answer ? <Answer value={answer.value} /> : null}
      {next ? <Button label="More" variant="neutral" busy={busy} onPress={() => { intent.current = null; void run({ cursor: next }); }} /> : null}
    </>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    title: { ...t.type('title', 'semibold'), color: c.cardForeground },
    text: { ...t.type('ui'), color: c.cardForeground },
    key: { ...t.type('ui', 'medium'), color: c.mutedForeground },
    group: { gap: t.space[2], paddingLeft: t.space[3] },
    wrap: { flexWrap: 'wrap' as const },
  };
}
