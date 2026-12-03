import type { Lang } from '../types/metro';

export type VoiceSpeed = 'slow' | 'normal';

const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;
let activeStreamCtx: AudioContext | null = null;
let activeSources: AudioBufferSourceNode[] = [];
let activeOnEnd: (() => void) | null = null;
let playbackSeq = 0;

export function playToneFeedback(kind: 'start' | 'stop' | 'ready'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    if (kind === 'start') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(587, now + 0.12);
    } else if (kind === 'ready') {
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.exponentialRampToValueAtTime(659, now + 0.14);
    } else {
      osc.frequency.setValueAtTime(494, now);
      osc.frequency.exponentialRampToValueAtTime(370, now + 0.12);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
    osc.onended = () => {
      void ctx.close().catch(() => undefined);
    };
  } catch {
    // Ignore audio feedback failure on restricted browsers
  }
}

export function stopSpeaking(): void {
  playbackSeq += 1;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  for (const src of activeSources) {
    try {
      src.stop();
      src.disconnect();
    } catch {
      // ignore already stopped
    }
  }
  activeSources = [];
  if (activeStreamCtx) {
    const ctx = activeStreamCtx;
    activeStreamCtx = null;
    void ctx.close().catch(() => undefined);
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speechSynthesis cancel errors
    }
  }
  if (activeOnEnd) {
    const endCb = activeOnEnd;
    activeOnEnd = null;
    endCb();
  }
}

function speakWithBrowserSynthesis(
  text: string,
  lang: Lang,
  speed: VoiceSpeed,
  mySeq: number,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const preferredLangs =
      lang === 'mr'
        ? ['mr-IN', 'mr', 'hi-IN', 'en-IN']
        : lang === 'hi'
          ? ['hi-IN', 'hi', 'en-IN']
          : ['en-IN', 'en-GB', 'en-US'];

    const voices = synth.getVoices();
    const matchedVoice =
      preferredLangs
        .map((code) =>
          voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()))
        )
        .find(Boolean) ?? null;

    if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = preferredLangs[0];
    }

    utterance.rate = speed === 'slow' ? 0.85 : 1.0;
    utterance.pitch = 1.0;

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (mySeq === playbackSeq) {
        activeOnEnd = null;
        onEnd?.();
      }
    };

    utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

async function tryStreamingTts(
  text: string,
  lang: Lang,
  speed: VoiceSpeed,
  mySeq: number,
  onEnd?: () => void
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  const abort = new AbortController();
  activeAbort = abort;

  const resp = await fetch('/api/speak-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang, speed }),
    signal: abort.signal,
  });

  if (!resp.ok || resp.status === 204 || !resp.body) {
    return false;
  }

  const ctx = new AudioCtx({ sampleRate: 24000 });
  activeStreamCtx = ctx;
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => undefined);
  }

  const reader = resp.body.getReader();
  let leftoverByte: number | null = null;
  let nextStartTime = ctx.currentTime + 0.04;
  let scheduledAny = false;
  let lastSource: AudioBufferSourceNode | null = null;

  try {
    while (true) {
      if (mySeq !== playbackSeq) {
        await reader.cancel().catch(() => undefined);
        return true;
      }
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;

      let combined: Uint8Array;
      if (leftoverByte !== null) {
        combined = new Uint8Array(value.length + 1);
        combined[0] = leftoverByte;
        combined.set(value, 1);
        leftoverByte = null;
      } else {
        combined = value;
      }

      if (combined.length % 2 === 1) {
        leftoverByte = combined[combined.length - 1];
        combined = combined.subarray(0, combined.length - 1);
      }
      if (combined.length < 2) continue;

      const sampleCount = combined.length / 2;
      const float32 = new Float32Array(sampleCount);
      const view = new DataView(combined.buffer, combined.byteOffset, combined.byteLength);
      for (let i = 0; i < sampleCount; i += 1) {
        float32[i] = view.getInt16(i * 2, true) / 32768;
      }

      const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
      audioBuffer.getChannelData(0).set(float32);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const startAt = Math.max(nextStartTime, ctx.currentTime + 0.02);
      src.start(startAt);
      nextStartTime = startAt + audioBuffer.duration;
      activeSources.push(src);
      lastSource = src;
      scheduledAny = true;
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return true;
    return false;
  }

  if (!scheduledAny) {
    return false;
  }

  if (lastSource) {
    lastSource.onended = () => {
      if (mySeq === playbackSeq) {
        activeSources = [];
        activeOnEnd = null;
        onEnd?.();
      }
    };
  } else {
    activeOnEnd = null;
    onEnd?.();
  }
  return true;
}

export async function speakText(
  text: string,
  lang: Lang,
  callbacks?: {
    speed?: VoiceSpeed;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (msg: string) => void;
  }
): Promise<void> {
  stopSpeaking();
  if (!text.trim()) return;

  const mySeq = playbackSeq;
  const speed: VoiceSpeed = callbacks?.speed ?? 'slow';
  activeOnEnd = callbacks?.onEnd ?? null;
  callbacks?.onStart?.();

  try {
    if (!IS_STATIC_MODE) {
      // 1. Play Gemini lady voice via low-latency streaming PCM TTS
      const streamed = await tryStreamingTts(text, lang, speed, mySeq, callbacks?.onEnd).catch(
        () => false
      );
      if (streamed || mySeq !== playbackSeq) {
        return;
      }

      // 2. Unary WAV Gemini TTS fallback
      const resp = await fetch('/api/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, speed }),
      }).catch(() => null);

      if (mySeq !== playbackSeq) return;

      if (resp && resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (mySeq !== playbackSeq) return;

        if (data.audioBase64) {
          const audio = new Audio(
            `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
          );
          activeAudio = audio;
          audio.onended = () => {
            activeAudio = null;
            if (mySeq === playbackSeq) {
              activeOnEnd = null;
              callbacks?.onEnd?.();
            }
          };
          audio.onerror = () => {
            activeAudio = null;
            if (mySeq === playbackSeq) {
              const spoke = speakWithBrowserSynthesis(text, lang, speed, mySeq, callbacks?.onEnd);
              if (!spoke) {
                activeOnEnd = null;
                callbacks?.onError?.('Could not play voice audio.');
                callbacks?.onEnd?.();
              }
            }
          };
          await audio.play();
          return;
        }
      }
    }

    // 3. Browser Web Speech API fallback (works offline & on GitHub Pages without an API key)
    if (mySeq !== playbackSeq) return;
    const spoke = speakWithBrowserSynthesis(text, lang, speed, mySeq, callbacks?.onEnd);
    if (!spoke) {
      activeOnEnd = null;
      callbacks?.onError?.('Voice playback is not supported in this browser.');
      callbacks?.onEnd?.();
    }
  } catch {
    if (mySeq === playbackSeq) {
      const spoke = speakWithBrowserSynthesis(text, lang, speed, mySeq, callbacks?.onEnd);
      if (!spoke) {
        activeOnEnd = null;
        callbacks?.onError?.('Voice playback unavailable right now.');
        callbacks?.onEnd?.();
      }
    }
  }
}
