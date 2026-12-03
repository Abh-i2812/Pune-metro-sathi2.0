import type { ComputedRoute, Lang } from '../types/metro';
import { playToneFeedback } from './voicePlayer';

export type LiveClientAction =
  | { type: 'route'; route: ComputedRoute }
  | { type: 'map'; stationId?: string | null }
  | { type: 'help'; issueId?: string | null }
  | { type: 'emergency' };

export interface LiveGeminiCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'closed' | 'error') => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onAction?: (action: LiveClientAction) => void;
  onError?: (message: string) => void;
}

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToPcmFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(len / 2);
  for (let i = 0; i < float32.length; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export class LiveGeminiSession {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private activePlaybackNodes: AudioBufferSourceNode[] = [];
  private nextStartTime = 0;
  private closed = false;

  async connect(
    lang: Lang,
    stationId: string | null,
    callbacks: LiveGeminiCallbacks
  ): Promise<void> {
    this.closed = false;
    callbacks.onStatusChange?.('connecting');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      callbacks.onStatusChange?.('error');
      callbacks.onError?.('Microphone is not supported in this browser.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      callbacks.onStatusChange?.('error');
      callbacks.onError?.('Microphone access was declined. You can type your question below.');
      return;
    }

    if (this.closed) {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }

    this.micStream = stream;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const inputCtx = new AudioCtx({ sampleRate: 16000 });
    const outputCtx = new AudioCtx({ sampleRate: 24000 });
    this.inputCtx = inputCtx;
    this.outputCtx = outputCtx;
    this.nextStartTime = outputCtx.currentTime;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/live-voice?lang=${encodeURIComponent(
      lang
    )}&stationId=${encodeURIComponent(stationId || '')}`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    const startMicStream = () => {
      if (this.closed || this.processor) return;
      playToneFeedback('ready');
      callbacks.onStatusChange?.('connected');

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      this.sourceNode = source;
      this.processor = processor;

      processor.onaudioprocess = (ev) => {
        if (this.closed || ws.readyState !== WebSocket.OPEN) return;
        const channel = ev.inputBuffer.getChannelData(0);
        const audio = pcmFloat32ToBase64(channel);
        ws.send(JSON.stringify({ audio }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    };

    ws.onopen = () => {
      if (this.closed) {
        ws.close();
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          ready?: boolean;
          audio?: string;
          interrupted?: boolean;
          inputTranscript?: string;
          outputTranscript?: string;
          action?: LiveClientAction;
          error?: string;
        };

        if (msg.ready) {
          startMicStream();
        }
        if (msg.interrupted) {
          this.stopQueuedPlayback();
        }
        if (msg.audio && this.outputCtx) {
          this.enqueuePcmAudio(msg.audio);
        }
        if (msg.inputTranscript) {
          callbacks.onInputTranscript?.(msg.inputTranscript);
        }
        if (msg.outputTranscript) {
          callbacks.onOutputTranscript?.(msg.outputTranscript);
        }
        if (msg.action) {
          callbacks.onAction?.(msg.action);
        }
        if (msg.error) {
          callbacks.onError?.(msg.error);
        }
      } catch {
        // ignore malformed websocket message
      }
    };

    ws.onerror = () => {
      if (!this.closed) {
        callbacks.onStatusChange?.('error');
        callbacks.onError?.('Live voice connection interrupted.');
      }
    };

    ws.onclose = () => {
      if (!this.closed) {
        this.cleanupAudio();
        callbacks.onStatusChange?.('closed');
      }
    };
  }

  private enqueuePcmAudio(base64: string): void {
    const ctx = this.outputCtx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const float32 = base64ToPcmFloat32(base64);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(this.nextStartTime, ctx.currentTime + 0.02);
    src.start(startAt);
    this.nextStartTime = startAt + buffer.duration;
    this.activePlaybackNodes.push(src);
    src.onended = () => {
      this.activePlaybackNodes = this.activePlaybackNodes.filter((n) => n !== src);
    };
  }

  private stopQueuedPlayback(): void {
    for (const node of this.activePlaybackNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activePlaybackNodes = [];
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  private cleanupAudio(): void {
    this.stopQueuedPlayback();
    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((tr) => tr.stop());
      this.micStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => undefined);
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => undefined);
      this.outputCtx = null;
    }
  }

  disconnect(): void {
    if (this.closed) return;
    this.closed = true;
    playToneFeedback('stop');
    this.cleanupAudio();
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }
  }
}
