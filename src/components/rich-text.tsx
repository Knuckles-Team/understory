import { ScrollView, Text, View } from 'react-native';
import { blocksOf, type Span } from '@/src/lib/chat/rich';
import { mono, useStyles, type Theme } from '@/src/theme';

function Spans({ spans }: { spans: Span[] }) {
  const styles = useStyles(makeStyles);
  return spans.map((span, at) => (
    <Text key={at} style={span.mark === 'strong' ? styles.strong : span.mark === 'code' ? styles.code : undefined}>
      {span.text}
    </Text>
  ));
}

/** An answer with its headings, lists, strong words and pieces of code. */
export function RichText({ text }: { text: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.blocks}>
      {blocksOf(text).map((block, at) => {
        if (block.kind === 'code') {
          return (
            <ScrollView key={at} horizontal style={styles.codeBlock} contentContainerStyle={styles.codeInside}>
              <Text style={styles.code} selectable>
                {block.text}
              </Text>
            </ScrollView>
          );
        }
        if (block.kind === 'item') {
          return (
            <View key={at} style={styles.item}>
              <Text style={styles.lead}>{block.lead}</Text>
              <Text style={styles.itemText} selectable>
                <Spans spans={block.spans} />
              </Text>
            </View>
          );
        }
        return (
          <Text key={at} style={block.kind === 'heading' ? styles.heading : styles.text} selectable>
            <Spans spans={block.spans} />
          </Text>
        );
      })}
    </View>
  );
}

function makeStyles(t: Theme) {
  const c = t.color;
  return {
    blocks: { gap: t.space[2] },
    text: { ...t.type('body'), color: c.foreground },
    heading: { ...t.type('title', 'semibold'), color: c.foreground, marginTop: t.space[1] },
    strong: { fontFamily: t.font.semibold },
    code: { ...t.type('ui'), fontFamily: mono, color: c.foreground },
    codeBlock: { backgroundColor: c.muted, borderRadius: t.radius.control },
    codeInside: { padding: t.space[3] },
    item: { flexDirection: 'row' as const, gap: t.space[2] },
    lead: { ...t.type('body'), color: c.mutedForeground, minWidth: t.space[4] },
    itemText: { ...t.type('body'), color: c.foreground, flex: 1 },
  };
}
