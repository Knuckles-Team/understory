import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PushToTalk } from '@/src/components/push-to-talk';
import { ArboraError } from '@/src/lib/arbora/client';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

// The speech module is native. The stand-in stages the permission, the
// availability and the events exactly as the native module emits them, so the
// bound test drives the control through its real code path.
jest.mock('expo-speech-recognition', () => {
  const listeners = new Map<string, ((mockEvent: unknown) => void)[]>();
  return {
    ExpoSpeechRecognitionModule: {
      requestMicrophonePermissionsAsync: jest.fn(),
      isRecognitionAvailable: jest.fn(),
      supportsRecording: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
      abort: jest.fn(),
      addListener: jest.fn((name: string, listener: (mockEvent: unknown) => void) => {
        const list = listeners.get(name) ?? [];
        list.push(listener);
        listeners.set(name, list);
        return {
          remove: () => {
            const current = listeners.get(name) ?? [];
            listeners.set(name, current.filter((entry) => entry !== listener));
          },
        };
      }),
    },
    // Test-only: emit an event the way the native module would.
    __emit: (name: string, mockEvent: unknown) => {
      for (const listener of [...(listeners.get(name) ?? [])]) listener(mockEvent);
    },
  };
});

jest.mock('expo-file-system', () => {
  const deletedUris: string[] = [];
  // A class keeps `new File(uri)` constructible, the way the real module is.
  class MockFile {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    delete(): void {
      deletedUris.push(this.uri);
    }
  }
  return { File: MockFile, __deletedUris: deletedUris };
});

const requestPermission = ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync as unknown as jest.Mock;
const available = ExpoSpeechRecognitionModule.isRecognitionAvailable as unknown as jest.Mock;
const supportsRecording = ExpoSpeechRecognitionModule.supportsRecording as unknown as jest.Mock;
const start = ExpoSpeechRecognitionModule.start as unknown as jest.Mock;
const stop = ExpoSpeechRecognitionModule.stop as unknown as jest.Mock;
const abort = ExpoSpeechRecognitionModule.abort as unknown as jest.Mock;

type EmitFn = (name: string, event: unknown) => void;
const emit: EmitFn = (jest.requireMock('expo-speech-recognition') as { __emit: EmitFn }).__emit;
const deletedUris = (jest.requireMock('expo-file-system') as { __deletedUris: string[] }).__deletedUris;

const PERMISSION_GRANTED = { granted: true, status: 'granted', canAskAgain: true, expires: 'never' };
const PERMISSION_DENIED = { granted: false, status: 'denied', canAskAgain: false, expires: 'never' };

async function tick(ms: number): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

function finalResult(transcript: string): Record<string, unknown> {
  return {
    isFinal: true,
    results: [{ transcript, confidence: 1, segments: [], topLocaleAlternatives: [] }],
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  requestPermission.mockResolvedValue(PERMISSION_GRANTED);
  available.mockReturnValue(true);
  supportsRecording.mockReturnValue(true);
  deletedUris.length = 0;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('push to talk', () => {
  // spec: UNDERSTORY-SURFACES-R024
  test('one hold sends one message', async () => {
    const onWords = jest.fn().mockResolvedValue(undefined);
    await render(<PushToTalk onWords={onWords} />);
    const control = screen.getByLabelText('Hold to speak');
    await fireEvent(control, 'pressIn');
    await tick(0);
    // The microphone opens while the control is held, and the mark shows it.
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0]?.[0]).toMatchObject({ requiresOnDeviceRecognition: true, continuous: false });
    expect(screen.getByText('Listening… release to send')).toBeOnTheScreen();
    // The native side reports the recording and the words.
    emit('audiostart', { uri: 'file:///cache/recording.wav', timestamp: 1_000 });
    emit('audioend', { uri: 'file:///cache/recording.wav', timestamp: 2_000 });
    emit('result', finalResult('open the garage door'));
    await tick(1_000);
    await fireEvent(control, 'pressOut');
    expect(stop).toHaveBeenCalledTimes(1);
    await act(async () => {
      emit('end', null);
    });
    await tick(0);
    // One hold sends one message.
    expect(onWords).toHaveBeenCalledTimes(1);
    expect(onWords).toHaveBeenCalledWith('open the garage door');
    // The recording is deleted after the words were made.
    expect(deletedUris).toContain('file:///cache/recording.wav');
    expect(screen.getByText('Hold to speak')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R024
  test('a short hold sends nothing', async () => {
    const onWords = jest.fn().mockResolvedValue(undefined);
    await render(<PushToTalk onWords={onWords} />);
    const control = screen.getByLabelText('Hold to speak');
    await fireEvent(control, 'pressIn');
    await tick(0);
    await tick(100);
    await fireEvent(control, 'pressOut');
    // A hold that is too short sends nothing and refuses with the code.
    expect(abort).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
    expect(screen.getByText('SPEECH_TOO_SHORT')).toBeOnTheScreen();
    // The aborted session ends; the words never go out.
    await act(async () => {
      emit('error', { error: 'aborted', message: 'The user called abort().' });
      emit('end', null);
    });
    await tick(0);
    expect(onWords).not.toHaveBeenCalled();
    expect(screen.getByText('SPEECH_TOO_SHORT')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R024
  test('a hold without a microphone refuses with the code', async () => {
    available.mockReturnValue(false);
    const onWords = jest.fn().mockResolvedValue(undefined);
    await render(<PushToTalk onWords={onWords} />);
    await fireEvent(screen.getByLabelText('Hold to speak'), 'pressIn');
    await tick(0);
    expect(screen.getByText('CAPTURE_DEVICE_MISSING')).toBeOnTheScreen();
    expect(start).not.toHaveBeenCalled();
    expect(onWords).not.toHaveBeenCalled();
  });

  // spec: UNDERSTORY-SURFACES-R024
  test('a hold without the right to the microphone refuses with the code', async () => {
    requestPermission.mockResolvedValue(PERMISSION_DENIED);
    const onWords = jest.fn().mockResolvedValue(undefined);
    await render(<PushToTalk onWords={onWords} />);
    await fireEvent(screen.getByLabelText('Hold to speak'), 'pressIn');
    await tick(0);
    expect(screen.getByText('PERMISSION_MISSING')).toBeOnTheScreen();
    expect(start).not.toHaveBeenCalled();
    expect(onWords).not.toHaveBeenCalled();
  });

  // spec: UNDERSTORY-SURFACES-R024
  test('losing the connection at the release shows the refusal', async () => {
    const onWords = jest.fn().mockRejectedValue(
      new ArboraError('GATEWAY_UNREACHABLE', 502, true, {}, 'The connection was lost at the release.', 'r-24'),
    );
    await render(<PushToTalk onWords={onWords} />);
    const control = screen.getByLabelText('Hold to speak');
    await fireEvent(control, 'pressIn');
    await tick(0);
    emit('audioend', { uri: 'file:///cache/recording.wav', timestamp: 2_000 });
    emit('result', finalResult('open the garage door'));
    await tick(1_000);
    await fireEvent(control, 'pressOut');
    await act(async () => {
      emit('end', null);
    });
    await tick(0);
    // The words were made once and the recording was deleted...
    expect(onWords).toHaveBeenCalledTimes(1);
    expect(deletedUris).toContain('file:///cache/recording.wav');
    // ...and the lost connection is shown with its code, unchanged.
    expect(screen.getByText('GATEWAY_UNREACHABLE')).toBeOnTheScreen();
    expect(screen.getByText('The connection was lost at the release.')).toBeOnTheScreen();
  });

  // spec: UNDERSTORY-SURFACES-R024
  test('a hold that heard nothing sends nothing', async () => {
    const onWords = jest.fn().mockResolvedValue(undefined);
    await render(<PushToTalk onWords={onWords} />);
    const control = screen.getByLabelText('Hold to speak');
    await fireEvent(control, 'pressIn');
    await tick(0);
    await tick(1_000);
    await fireEvent(control, 'pressOut');
    // The session ends without a final result: nothing was recognized.
    await act(async () => {
      emit('error', { error: 'no-speech', message: 'No final speech was detected.' });
      emit('end', null);
    });
    await tick(0);
    expect(onWords).not.toHaveBeenCalled();
    expect(screen.getByText('Nothing was recognized.')).toBeOnTheScreen();
  });
});
