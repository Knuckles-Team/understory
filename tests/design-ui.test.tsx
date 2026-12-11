import { render, screen, within } from '@testing-library/react-native';
import { View } from 'react-native';
import { ErrorBanner, StatusMessage, TabLabel, type StatusKind } from '@/src/components/ui';
import { ArboraError } from '@/src/lib/arbora/client';

const WORDS: Record<StatusKind, string> = {
  loading: 'Loading…',
  empty: 'Nothing here yet.',
  stale: 'Stale.',
  denied: 'Denied.',
  error: 'Error.',
  success: 'Succeeded.',
  pending: 'Pending.',
};

describe('design primitives', () => {
  // spec: UNDERSTORY-DESIGN-R004
  test('shows each of the seven states in its own words', async () => {
    const entries = Object.entries(WORDS) as [StatusKind, string][];
    await render(
      <View>
        {entries.map(([status]) => (
          <View key={status} testID={`state-${status}`}>
            <StatusMessage status={status} />
          </View>
        ))}
      </View>,
    );
    for (const [status, word] of entries) {
      const box = within(screen.getByTestId(`state-${status}`));
      expect(box.getByText(word)).toBeOnTheScreen();
      expect(box.queryAllByRole('alert').length > 0).toBe(status === 'denied' || status === 'error');
    }
    expect(new Set(Object.values(WORDS)).size).toBe(7);
  });

  // spec: UNDERSTORY-DESIGN-R005
  test('labels a scope refusal as denied', async () => {
    await render(<ErrorBanner error={new ArboraError('SCOPE_REQUIRED', 403, false, {}, 'Missing scope', 'r-4')} />);
    expect(screen.getByText('Denied.')).toBeOnTheScreen();
    expect(screen.getByText('SCOPE_REQUIRED')).toBeOnTheScreen();
    expect(screen.getByText(/request_id: r-4 · HTTP 403/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-DESIGN-R005
  test('labels a server failure as an error with the alert role', async () => {
    await render(<ErrorBanner error={new ArboraError('INTERNAL', 500, true, {}, 'Request refused', 'r-5')} />);
    expect(screen.getByText('Error.')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-DESIGN-R007
  test('keeps a tab label whole at the system text size', async () => {
    await render(<TabLabel title="Approvals" focused={false} />);
    const label = screen.getByText('Approvals');
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
  });
});
