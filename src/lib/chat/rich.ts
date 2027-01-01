/**
 * The few marks that an answer uses, read into blocks. Text stays text: no
 * markup of an answer is ever run, and a link names its whole target.
 */
export interface Span {
  text: string;
  mark: 'plain' | 'strong' | 'code';
}

export type Block =
  | { kind: 'text' | 'heading'; spans: Span[] }
  | { kind: 'item'; lead: string; spans: Span[] }
  | { kind: 'code'; text: string };

const INLINE = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function spansOf(text: string): Span[] {
  const spans: Span[] = [];
  let at = 0;
  const plain = (words: string) => {
    if (words) spans.push({ text: words, mark: 'plain' });
  };
  for (const found of text.matchAll(INLINE)) {
    plain(text.slice(at, found.index));
    if (found[1]) spans.push({ text: found[1], mark: 'strong' });
    else if (found[2]) spans.push({ text: found[2], mark: 'code' });
    else plain(found[3] === found[4] ? found[4] : `${found[3]} (${found[4]})`);
    at = found.index + found[0].length;
  }
  plain(text.slice(at));
  return spans;
}

function lineBlock(line: string): Block {
  const heading = /^#{1,6}\s+(.*)$/.exec(line);
  if (heading) return { kind: 'heading', spans: spansOf(heading[1]) };
  const item = /^\s*(?:([-*•])|(\d+[.)]))\s+(.*)$/.exec(line);
  if (item) return { kind: 'item', lead: item[2] ?? '•', spans: spansOf(item[3]) };
  return { kind: 'text', spans: spansOf(line) };
}

export function blocksOf(answer: string): Block[] {
  const blocks: Block[] = [];
  let code: string[] | null = null;
  for (const line of answer.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      if (code) blocks.push({ kind: 'code', text: code.join('\n') });
      code = code ? null : [];
    } else if (code) code.push(line);
    else if (line.trim()) blocks.push(lineBlock(line));
  }
  if (code && code.length > 0) blocks.push({ kind: 'code', text: code.join('\n') });
  return blocks;
}
