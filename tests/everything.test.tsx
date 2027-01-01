import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { items } from '@/src/app/everything';
import { OperationRunner } from '@/src/components/operation';
import { pageFor, readDescription } from '@/src/lib/arbora/catalog';
import { ArboraError, invoke } from '@/src/lib/arbora/client';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/arbora/client', () => ({ ...jest.requireActual('@/src/lib/arbora/client'), invoke: jest.fn() }));
const invokeMock = invoke as jest.MockedFunction<typeof invoke>;

const body = (schema: object) => ({ post: { summary: 'Make a note', requestBody: { content: { 'application/json': { schema } } } } });

const DOCUMENT = {
  paths: {
    '/api/v1/ops/notes.create': body({
      type: 'object',
      required: ['text'],
      properties: {
        pinned: { type: 'boolean' },
        text: { type: 'string', maxLength: 80 },
        when: { anyOf: [{ $ref: '#/$defs/When' }, { type: 'null' }] },
        api_token: { type: 'string' },
        max_tokens: { type: 'integer', default: 5 },
      },
      $defs: { When: { type: 'object', properties: { day: { type: 'string', format: 'date' } } } },
    }),
  },
};

beforeEach(async () => {
  invokeMock.mockReset();
  await AsyncStorage.clear();
});

describe('everything arbora can do', () => {
  // spec: UNDERSTORY-SURFACES-R045
  test('the fields come from the description, required first and secrets masked', () => {
    const [operation] = readDescription(DOCUMENT);
    expect(operation?.fields.map((f) => [f.name, f.kind, f.secret])).toEqual([
      ['text', 'text', false],
      ['pinned', 'flag', false],
      ['when', 'group', false],
      ['api_token', 'text', true],
      ['max_tokens', 'number', false],
    ]);
  });

  // spec: UNDERSTORY-SURFACES-R045
  test('search cuts the list, and a page of its own is linked', () => {
    const many = Array.from({ length: 600 }, (_, n) => ({ id: `area${n % 20}.op${n}`, title: `Thing ${n}`, area: `area${n % 20}`, fields: [] }));
    expect(items(many, 'thing 599', []).map((item) => item.key)).toEqual(['area:area19', 'area19.op599']);
    expect(items(many, '', ['area1.op1'])[1]?.key).toBe('recent:area1.op1');
    expect(pageFor('memories.delete')).toBe('/memories');
    expect(pageFor('notes.create')).toBeNull();
  });

  // spec: UNDERSTORY-SURFACES-R045
  test('a held change is sent again only after the yes, with the same key', async () => {
    const held = new ArboraError('CONFIRMATION_REQUIRED', 428, false, { plan_ref: 'plan-1', plan: { does: 'writes a note' } }, 'Confirm.');
    invokeMock.mockRejectedValueOnce(held).mockResolvedValueOnce({ value: { id: 'note-1' } });
    const [operation] = readDescription(DOCUMENT);
    await render(<OperationRunner operation={operation!} />);
    await fireEvent.changeText(screen.getByLabelText('text *'), 'buy tea');
    await fireEvent.press(screen.getByText('Run'));
    expect(await screen.findByText(/writes a note/)).toBeOnTheScreen();
    expect(invokeMock).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Yes, do it'));
    expect(await screen.findByText(/note-1/)).toBeOnTheScreen();
    const [first, second] = invokeMock.mock.calls;
    expect(second?.[1]).toEqual({ text: 'buy tea' });
    expect(second?.[2]).toEqual({ idempotencyKey: first?.[2]?.idempotencyKey, planRef: 'plan-1' });
  });
});
