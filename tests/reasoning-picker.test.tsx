import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  ReasoningAnswer,
  ReasoningPicker,
  type ReasoningModel,
} from '@/src/components/reasoning-picker';
import { ArboraError } from '@/src/lib/arbora/client';
import { model, modelsList, standIn } from './helpers/stand-ins';

/** The models of a served models.list answer, checked against the pinned schema. */
function servedModels(models: Record<string, unknown>[]): ReasoningModel[] {
  const answer = standIn('models-list', modelsList(models));
  const value = answer['value'] as { models: ReasoningModel[] };
  return value.models;
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('reasoning picker', () => {
  // spec: UNDERSTORY-SURFACES-R025
  test('offers the values of the model', async () => {
    const [chosen] = servedModels([
      model({ reasoning: { form: 'level', values: ['least', 'most'], default: 'least' } }),
    ]);
    const onChange = jest.fn();
    await render(<ReasoningPicker model={chosen} value={null} onChange={onChange} />);
    // Free choice, plus the values the served list holds — and nothing else.
    expect(screen.getByText('Free choice')).toBeOnTheScreen();
    expect(screen.getByText('least')).toBeOnTheScreen();
    expect(screen.getByText('most')).toBeOnTheScreen();
    // One press sends one wish: the served value, unchanged.
    await fireEvent.press(screen.getByText('most'));
    expect(onChange).toHaveBeenCalledWith('most');
    // Free choice sends no wish: without a wish the choice is free.
    await fireEvent.press(screen.getByText('Free choice'));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  // spec: UNDERSTORY-SURFACES-R025
  test('shows a model of each form', async () => {
    const forms: [string, string[]][] = [
      ['switch', ['off']],
      ['level', ['least', 'most']],
      ['budget', ['1000', '4000']],
    ];
    for (const [form, values] of forms) {
      const [chosen] = servedModels([model({ reasoning: { form, values, default: null } })]);
      const view = await render(<ReasoningPicker model={chosen} value={null} onChange={jest.fn()} />);
      expect(screen.getByText('Free choice')).toBeOnTheScreen();
      for (const servedValue of values) {
        expect(screen.getByText(servedValue)).toBeOnTheScreen();
      }
      await view.unmount();
    }
  });

  // spec: UNDERSTORY-SURFACES-R025
  test('shows a model with unknown controls', async () => {
    // The served model carries no reasoning control: unknown controls.
    const [chosen] = servedModels([model()]);
    await render(<ReasoningPicker model={chosen} value={null} onChange={jest.fn()} />);
    expect(screen.getByText('Free choice')).toBeOnTheScreen();
    expect(screen.getByText(/serves no reasoning controls/)).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R025
  test('shows a refused value with the allowed ones', async () => {
    for (const code of ['REASONING_VALUE_UNKNOWN', 'REASONING_VALUE_FORBIDDEN'] as const) {
      const message = 'The value is not served. The served values are: least, most.';
      const view = await render(
        <ReasoningAnswer
          wish="extreme"
          attempts={[{ asked: 'extreme', chosen: null, used: null }]}
          refusal={new ArboraError(code, 400, false, {}, message)}
        />,
      );
      // The refusal is shown with its code; the allowed ones come from the
      // producer's message and the client adds no code.
      expect(screen.getByText(code)).toBeOnTheScreen();
      expect(screen.getByText(message)).toBeOnTheScreen();
      expect(screen.getByText('Used: not known')).toBeOnTheScreen();
      await view.unmount();
    }
  });

  // spec: UNDERSTORY-SURFACES-R025
  test('shows an answer with two attempts', async () => {
    const onRetry = jest.fn();
    await render(
      <ReasoningAnswer
        wish="least"
        attempts={[
          { asked: 'least', chosen: 'least', used: 'least' },
          { asked: 'least', chosen: 'most', used: 'most' },
        ]}
        onRetry={onRetry}
      />,
    );
    // The setting that was used, and the sentence when it differs.
    expect(screen.getByText('Used: most')).toBeOnTheScreen();
    expect(screen.getByText('The answer used most instead of the wished least.')).toBeOnTheScreen();
    // More than one attempt is said.
    expect(screen.getByText('The answer took 2 attempts.')).toBeOnTheScreen();
    // A person can ask for another try.
    await fireEvent.press(screen.getByText('Ask for another try'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
