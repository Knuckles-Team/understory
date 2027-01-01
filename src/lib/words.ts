/** Words of the served states, doors and operations as a person reads them. */

const STATES: Record<string, string> = {
  queued: 'begins',
  submitted: 'begins',
  active: 'works',
  running: 'works',
  working: 'works',
  pending_approval: 'waits for a yes',
  'input-required': 'waits for you',
  open_questions: 'has a question',
  needs_check: 'needs a look',
  paused: 'paused',
  done: 'done',
  completed: 'done',
  succeeded: 'done',
  failed: 'failed',
  canceled: 'stopped',
  cancelled: 'stopped',
};

/** A served state in plain words; a state without words keeps its own name. */
export function stateWords(state: string): string {
  return STATES[state.toLowerCase()] ?? state.replace(/[_-]/g, ' ');
}

/** The states in which a run waits for a person and not for a machine. */
export function waitsForPerson(state: string): boolean {
  return ['pending_approval', 'input-required', 'open_questions', 'needs_check'].includes(state.toLowerCase());
}

const DOORS: [RegExp, string][] = [
  [/webui|overstory|browser/i, 'browser'],
  [/terminal|tuig/i, 'terminal'],
  [/desktop|axil/i, 'desktop'],
  [/telegram/i, 'Telegram'],
  [/mcp|native|understory|phone/i, 'phone'],
];

/** The front door that a client belongs to; an unknown client keeps its name. */
export function doorWords(client: string): string {
  return DOORS.find(([known]) => known.test(client))?.[1] ?? client;
}

/** `calendar.events.create` reads as "Calendar: events create". */
export function operationWords(operation: string): string {
  const [first = '', ...rest] = operation.split('.').map((part) => part.replace(/[_-]/g, ' '));
  const name = first.charAt(0).toUpperCase() + first.slice(1);
  return rest.length > 0 ? `${name}: ${rest.join(' ')}` : name;
}
