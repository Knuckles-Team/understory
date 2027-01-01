import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { File } from 'expo-file-system';
import { ErrorBanner, Icon, StatusMessage } from '@/src/components/ui';
import { useStyles, useTheme, type Theme } from '@/src/theme';

/**
 * The speech control (UNDERSTORY-SURFACES-R024): a person speaks an
 * instruction while the control is held. The words are made on the phone —
 * on-device speech recognition — because the door serves no speech operation.
 * The microphone is open only while the control is held, and a mark shows it.
 * On release the words are sent once as one message through the present
 * message call and the person reads them in the thread. A hold that is too
 * short sends nothing, and the recording is deleted after the words were
 * made.
 */

/** A hold shorter than this sends nothing (the row's SPEECH_TOO_SHORT). */
const MIN_HOLD_MS = 500;

type Phase = 'idle' | 'listening' | 'sending';

interface Refusal {
  code: string;
  message: string;
}

export interface PushToTalkProps {
  /** The words are sent once as one message through this call. */
  onWords: (words: string) => Promise<void>;
  disabled?: boolean;
  /** The locale the words are made in. */
  lang?: string;
}

export function PushToTalk({ onWords, disabled = false, lang = 'en-US' }: PushToTalkProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [nothingHeard, setNothingHeard] = useState(false);
  const wordsRef = useRef<string[]>([]);
  const recordingUriRef = useRef<string | null>(null);
  const heldAtRef = useRef(0);
  const awaitingEndRef = useRef(false);
  const startingRef = useRef(false);
  const cancelledRef = useRef(false);
  const theme = useTheme();
  const styles = useStyles(makeStyles);

  /** The recording never stays: it is deleted once the words were made. */
  const discardRecording = useCallback(async () => {
    const uri = recordingUriRef.current;
    recordingUriRef.current = null;
    if (!uri) return;
    try {
      new File(uri).delete();
    } catch {
      // The recording is already gone; nothing stays to delete.
    }
  }, []);

  /** A refusal stops the hold; the code comes from the row or the producer. */
  const refuse = useCallback((code: string, message: string) => {
    awaitingEndRef.current = false;
    setRefusal({ code, message });
    setPhase('idle');
  }, []);

  /** One release, one finalize: the words go out at most once per hold. */
  const finalize = useCallback(async () => {
    const words = wordsRef.current.join(' ').trim();
    await discardRecording();
    if (!words) {
      setNothingHeard(true);
      setPhase('idle');
      return;
    }
    setPhase('sending');
    try {
      await onWords(words);
      setPhase('idle');
    } catch (err) {
      // The connection can be lost at the release; the refusal shows unchanged.
      setFailure(err);
      setPhase('idle');
    }
  }, [discardRecording, onWords]);

  useEffect(() => {
    const subscriptions = [
      ExpoSpeechRecognitionModule.addListener('result', (event) => {
        if (!event.isFinal) return;
        const transcript = event.results[0]?.transcript;
        if (typeof transcript === 'string' && transcript.trim().length > 0) {
          wordsRef.current.push(transcript.trim());
        }
      }),
      ExpoSpeechRecognitionModule.addListener('audiostart', (event) => {
        if (event.uri) recordingUriRef.current = event.uri;
      }),
      ExpoSpeechRecognitionModule.addListener('audioend', (event) => {
        if (event.uri) recordingUriRef.current = event.uri;
      }),
      ExpoSpeechRecognitionModule.addListener('error', (event) => {
        if (event.error === 'aborted' || event.error === 'no-speech') return;
        if (event.error === 'not-allowed') {
          refuse('PERMISSION_MISSING', 'The microphone right was not granted.');
          return;
        }
        if (
          event.error === 'audio-capture' ||
          event.error === 'service-not-allowed' ||
          event.error === 'language-not-supported'
        ) {
          refuse('CAPTURE_DEVICE_MISSING', 'The phone holds no speech capture device for this hold.');
          return;
        }
        refuse(event.error, event.message);
      }),
      ExpoSpeechRecognitionModule.addListener('end', () => {
        const wasAwaiting = awaitingEndRef.current;
        awaitingEndRef.current = false;
        if (!wasAwaiting) {
          // An aborted or errored session: no recording stays either.
          void discardRecording();
          return;
        }
        void finalize();
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, [discardRecording, finalize, refuse]);

  const beginHold = useCallback(async () => {
    if (disabled || phase !== 'idle' || startingRef.current) return;
    startingRef.current = true;
    cancelledRef.current = false;
    setRefusal(null);
    setFailure(null);
    setNothingHeard(false);
    try {
      const permission = await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
      if (cancelledRef.current) return;
      if (!permission.granted) {
        setRefusal({ code: 'PERMISSION_MISSING', message: 'The microphone right was not granted.' });
        return;
      }
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setRefusal({ code: 'CAPTURE_DEVICE_MISSING', message: 'The phone holds no speech capture device for this hold.' });
        return;
      }
      wordsRef.current = [];
      recordingUriRef.current = null;
      heldAtRef.current = Date.now();
      setPhase('listening');
      // The words are made on the phone: the door serves no speech operation,
      // so the hold asks for on-device recognition.
      ExpoSpeechRecognitionModule.start({
        lang,
        interimResults: false,
        continuous: false,
        requiresOnDeviceRecognition: true,
        recordingOptions: ExpoSpeechRecognitionModule.supportsRecording() ? { persist: true } : undefined,
      });
    } catch (err) {
      setFailure(err);
    } finally {
      startingRef.current = false;
    }
  }, [disabled, lang, phase]);

  const endHold = useCallback(() => {
    if (startingRef.current) {
      // Released while the permission dialog was up: the mic never opened.
      cancelledRef.current = true;
      return;
    }
    if (phase !== 'listening') return;
    if (Date.now() - heldAtRef.current < MIN_HOLD_MS) {
      ExpoSpeechRecognitionModule.abort();
      setRefusal({ code: 'SPEECH_TOO_SHORT', message: 'The hold was too short; nothing was sent.' });
      setPhase('idle');
      return;
    }
    awaitingEndRef.current = true;
    ExpoSpeechRecognitionModule.stop();
  }, [phase]);

  const listening = phase === 'listening';
  return (
    <View style={styles.wrap}>
      <Pressable
        onPressIn={() => {
          void beginHold();
        }}
        onPressOut={() => {
          endHold();
        }}
        disabled={disabled || phase === 'sending'}
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Listening. Release to send.' : 'Hold to speak'}
        accessibilityState={{ disabled }}
        style={[styles.control, listening && styles.listening]}
      >
        <Icon
          name={listening ? 'radio' : 'mic'}
          size={20}
          color={listening ? theme.color.dragonInk : theme.color.mutedForeground}
        />
        <Text style={[styles.label, listening && styles.labelListening]}>
          {listening ? 'Listening… release to send' : phase === 'sending' ? 'Sending…' : 'Hold to speak'}
        </Text>
      </Pressable>
      {nothingHeard ? <StatusMessage status="empty" label="Nothing was recognized." detail="The hold sent nothing." /> : null}
      {refusal ? <ErrorBanner error={refusal} /> : null}
      {failure ? <ErrorBanner error={failure} /> : null}
    </View>
  );
}

function makeStyles(t: Theme) {
  return {
    wrap: { gap: t.space[2] },
    control: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: t.space[2],
      minHeight: t.target.comfortable,
      paddingHorizontal: t.space[3],
      borderRadius: t.radius.control,
      borderWidth: 1,
      borderColor: t.color.border,
      backgroundColor: t.color.card,
    },
    listening: { borderColor: t.color.dragonInk, borderWidth: 2 },
    label: { ...t.type('ui', 'medium'), color: t.color.foreground },
    labelListening: { color: t.color.dragonInk },
  };
}
