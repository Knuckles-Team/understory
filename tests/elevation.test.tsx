import { act, fireEvent, render, screen } from '@testing-library/react-native';
import NewElevation from '@/src/app/elevation/new';
import { requestElevation } from '@/src/lib/arbora/ops';
import { elevationWrite, standIn } from './helpers/stand-ins';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/src/lib/arbora/ops', () => ({
  ...jest.requireActual('@/src/lib/arbora/ops'),
  requestElevation: jest.fn(),
}));

const requestMock = requestElevation as jest.MockedFunction<typeof requestElevation>;

beforeEach(() => {
  requestMock.mockReset();
});

async function submit(): Promise<void> {
  await act(async () => {
    await fireEvent.press(screen.getAllByText('Request elevation').at(-1) as never);
  });
}

describe('elevation request', () => {
  // spec: UNDERSTORY-SURFACES-R005
  test('refuses a request without a scope, a valid span or a justification', async () => {
    await render(<NewElevation />);
    await submit();
    expect(screen.getByText(/Add at least one scope/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('graph name'), 'finance');
    await fireEvent.changeText(screen.getByPlaceholderText('min'), '1441');
    await submit();
    expect(screen.getByText(/Span must be between 1 minute and 24 hours/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('min'), '60');
    await submit();
    expect(screen.getByText(/A justification is required/)).toBeOnTheScreen();
    expect(requestMock).not.toHaveBeenCalled();
  });

  // spec: UNDERSTORY-SURFACES-R005
  test('submits the request and shows the digest receipt', async () => {
    // The served answer of access.elevation.request: the elevation plus its
    // receipt (UNDERSTORY-SURFACES-R021 stand-in).
    requestMock.mockResolvedValue(
      standIn('elevation-write', elevationWrite({ receipt: { audit_ref: 'audit-1', request_digest: 'digest-xyz' } })),
    );
    await render(<NewElevation />);
    await fireEvent.changeText(screen.getByPlaceholderText('graph name'), 'finance');
    await fireEvent.changeText(screen.getByPlaceholderText('Why this elevation is needed…'), 'quarter close');
    await submit();
    expect(requestMock).toHaveBeenCalledWith({
      scopes: [{ graph: 'finance', action: 'read' }],
      spanMs: 3_600_000,
      justification: 'quarter close',
    });
    expect(await screen.findByText(/digest-xyz/)).toBeOnTheScreen();
  });
});
