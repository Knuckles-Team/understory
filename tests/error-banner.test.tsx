import { fireEvent, render, screen } from '@testing-library/react-native';
import { ErrorBanner } from '@/src/components/ui';
import { ArboraError } from '@/src/lib/arbora/client';

describe('error banner', () => {
  // spec: UNDERSTORY-DOOR-R002
  test('shows the code, the message, the request id and the HTTP status', async () => {
    const error = new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-1');
    await render(<ErrorBanner error={error} />);
    expect(screen.getByText('INTERNAL')).toBeOnTheScreen();
    expect(screen.getByText('Request refused')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-1/)).toBeOnTheScreen();
    expect(screen.getByText(/HTTP 500/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-DOOR-R002
  test('offers a retry that calls the screen back', async () => {
    const retry = jest.fn();
    await render(<ErrorBanner error={new Error('boom')} onRetry={retry} />);
    await fireEvent.press(screen.getByText('Retry'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  // spec: UNDERSTORY-DOOR-R002
  test('renders nothing without an error', async () => {
    await render(<ErrorBanner error={null} />);
    expect(screen.queryByText('Retry')).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });
});
