import type { Lang } from '../types/metro';
import { playToneFeedback } from './voicePlayer';

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface SpeechCaptureHandle {
  stop: () => void;
}

/**
 * Starts speech capture. Uses browser Web Speech Recognition directly when no AI backend
 * transcription is available (e.g. static GitHub Pages without API key), otherwise records audio
 * for Gemini multimodal transcription.
 */
export async function startSpeechCapture(options: {
  lang: Lang;
  preferBrowserRecognition: boolean;
  onTranscript: (transcript: string) => void;
  onAudio: (audioBase64: string, mimeType: string) => void;
  onError: (message: string) => void;
  onStopped: () => void;
}): Promise<SpeechCaptureHandle | null> {
  const Recognition = getSpeechRecognitionCtor();

  if (options.preferBrowserRecognition && Recognition) {
    try {
      const rec = new Recognition();
      rec.lang = options.lang === 'mr' ? 'mr-IN' : options.lang === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      let gotResult = false;

      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript?.trim();
        if (text) {
          gotResult = true;
          options.onTranscript(text);
        }
      };
      rec.onerror = () => {
        options.onError('Could not capture speech. Please type your question below.');
      };
      rec.onend = () => {
        playToneFeedback('stop');
        options.onStopped();
        if (!gotResult) {
          // No speech detected; user can try again or type
        }
      };

      playToneFeedback('start');
      rec.start();
      return {
        stop: () => {
          try {
            rec.stop();
          } catch {
            // ignore
          }
        },
      };
    } catch {
      // fall through to MediaRecorder
    }
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    options.onError('Microphone is not supported in this browser. Please type your question.');
    return null;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      options.onStopped();
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        options.onAudio(reader.result as string, blob.type || 'audio/webm');
      };
      reader.readAsDataURL(blob);
    };

    recorder.start();
    playToneFeedback('start');
    return {
      stop: () => {
        playToneFeedback('stop');
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      },
    };
  } catch {
    options.onError('Microphone permission declined. Please type your question instead.');
    return null;
  }
}
