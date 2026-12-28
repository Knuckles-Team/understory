// spec: UNDERSTORY-SURFACES-R021

import {
  ANSWER_STAND_INS,
  AnswerMismatch,
  checkAnswer,
  plantWrongField,
  schemaNames,
} from './helpers/stand-ins';

// The bound test of UNDERSTORY-SURFACES-R021: every stand-in for an answer
// of arbora fits the schema arbora publishes (pinned under tests/schemas/),
// and a planted wrong field turns the check red. A stand-in without a
// schema and without a recorded version fails here.

const PRIVATE_HOST = /\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(arpa|internal|lan|home|corp|localdomain)\b/i;
const PRIVATE_ADDRESS = /\b(10\.\d{1,3}|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/;
const HOME_PATH = /(\/home\/[a-z][a-z0-9_-]*\/|\/Users\/[A-Za-z][A-Za-z0-9_-]*\/)/;

describe('answer stand-ins', () => {
  // spec: UNDERSTORY-SURFACES-R021
  test('every stand-in fits its schema', () => {
    const known = new Set(schemaNames());
    expect(ANSWER_STAND_INS.length).toBeGreaterThan(0);
    for (const entry of ANSWER_STAND_INS) {
      // A stand-in without a schema fails: the entry names a pinned schema.
      expect(known.has(entry.schema)).toBe(true);
      expect(() => checkAnswer(entry.schema, entry.value)).not.toThrow();
    }
    // Every pinned schema carries at least one stand-in, so a new schema
    // without a stand-in also turns this test red.
    for (const name of schemaNames()) {
      expect(ANSWER_STAND_INS.some((entry) => entry.schema === name)).toBe(true);
    }
  });

  // spec: UNDERSTORY-SURFACES-R021
  test('a planted wrong field fails the schema of every stand-in', () => {
    for (const entry of ANSWER_STAND_INS) {
      const planted = plantWrongField(entry.schema, entry.value);
      let mismatch: unknown = null;
      try {
        checkAnswer(entry.schema, planted);
      } catch (error) {
        mismatch = error;
      }
      expect(mismatch).toBeInstanceOf(AnswerMismatch);
    }
  });

  // spec: UNDERSTORY-SURFACES-R021
  test('a stand-in keeps the shape of its schema when a field is missing', () => {
    // The elevation page answers with its elevations; a page without them
    // is not an answer of arbora and must fail.
    expect(() => checkAnswer('elevation-page', {})).toThrow(AnswerMismatch);
    expect(() => checkAnswer('approvals-list', { items: [] })).not.toThrow();
    expect(() => checkAnswer('capacity-agents-running', { schema_version: '1', count: 0, agents: [] })).toThrow(AnswerMismatch);
  });

  // spec: UNDERSTORY-SURFACES-R021
  test('the stand-ins hold no private content', () => {
    const text = JSON.stringify(ANSWER_STAND_INS);
    expect(PRIVATE_HOST.test(text)).toBe(false);
    expect(PRIVATE_ADDRESS.test(text)).toBe(false);
    expect(HOME_PATH.test(text)).toBe(false);
  });
});
