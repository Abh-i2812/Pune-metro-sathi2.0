import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ComputedRoute, Lang, LocationAnalysisResult } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { voiceNavigateWithFallback, type AppDataBundle } from '../utils/appClient';
import { startSpeechCapture, type SpeechCaptureHandle } from '../utils/speechCapture';
import { speakText, stopSpeaking, type VoiceSpeed } from '../utils/voicePlayer';

interface DirectGeminiBarProps {
  bundle: AppDataBundle;
  lang: Lang;
  t: Translations;
  aiConfigured: boolean;
  serverAvailable: boolean;
  currentStationId: string | null;
  locationAnalysis: LocationAnalysisResult | null;
  seniorAutoSpeak: boolean;
  voiceSpeed: VoiceSpeed;
  onToggleSeniorAutoSpeak: () => void;
  onChangeVoiceSpeed: (speed: VoiceSpeed) => void;
  onOpenVoiceDrawer: () => void;
  onApplyRoute: (route: ComputedRoute) => void;
  onRequestLocate: () => void;
  onOpenMap: () => void;
  onOpenTicketHelp: () => void;
  onOpenEmergency: () => void;
}

export const DirectGeminiBar: React.FC<DirectGeminiBarProps> = ({
  bundle,
  lang,
  t,
  aiConfigured,
  serverAvailable,
  currentStationId,
  locationAnalysis,
  seniorAutoSpeak,
  voiceSpeed,
  onToggleSeniorAutoSpeak,
  onChangeVoiceSpeed,
  onOpenVoiceDrawer,
  onApplyRoute,
  onRequestLocate,
  onOpenMap,
  onOpenTicketHelp,
  onOpenEmergency,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const captureRef = useRef<SpeechCaptureHandle | null>(null);

  useEffect(() => {
    setReply(null);
    setErrorMsg(null);
    setPrompt('');
  }, [lang]);

  const runDirectQuery = async (payload: {
    transcript?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const data = await voiceNavigateWithFallback(
        bundle,
        payload,
        lang,
        currentStationId,
        locationAnalysis
      );
      if (data.error) {
        setErrorMsg(data.error);
        return;
      }

      if (data.transcript && !payload.transcript) {
        setPrompt(data.transcript);
      }

      if (data.intent === 'locate' && !data.fromStationId) {
        onRequestLocate();
        return;
      }

      if (data.replyText) {
        setReply(data.replyText);
        void speakText(data.replyText, lang, {
          speed: voiceSpeed,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
        });
      }

      if (data.route) {
        onApplyRoute(data.route);
      } else if (data.intent === 'map') {
        onOpenMap();
      } else if (data.intent === 'help') {
        onOpenTicketHelp();
      } else if (data.intent === 'emergency') {
        onOpenEmergency();
      }
    } catch {
      setErrorMsg('Could not process your request right now.');
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = async () => {
    if (recording && captureRef.current) {
      captureRef.current.stop();
      captureRef.current = null;
      setRecording(false);
      return;
    }

    setErrorMsg(null);
    stopSpeaking();

    const handle = await startSpeechCapture({
      lang,
      preferBrowserRecognition: !aiConfigured,
      onTranscript: (transcript) => {
        setPrompt(transcript);
        void runDirectQuery({ transcript });
      },
      onAudio: (audioBase64, mimeType) => {
        void runDirectQuery({ audioBase64, mimeType });
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setRecording(false);
      },
      onStopped: () => {
        captureRef.current = null;
        setRecording(false);
      },
    });

    if (handle) {
      captureRef.current = handle;
      setRecording(true);
    }
  };

  return (
    <section
      aria-label={t.directGeminiTitle}
      className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-slate-900 text-white inline-flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            {t.directGeminiTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Speed Selector */}
          <div className="flex items-center bg-slate-100 rounded-xl p-1" role="group" aria-label={t.voiceSpeedLabel}>
            {(['slow', 'normal'] as VoiceSpeed[]).map((spd) => {
              const active = voiceSpeed === spd;
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onChangeVoiceSpeed(spd)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {spd === 'slow' ? t.voiceSpeedSlow : t.voiceSpeedNormal}
                </button>
              );
            })}
          </div>

          {/* Auto-Speak Toggle */}
          <button
            type="button"
            onClick={onToggleSeniorAutoSpeak}
            aria-pressed={seniorAutoSpeak}
            className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors ${
              seniorAutoSpeak
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-800 border-slate-300 hover:border-slate-900'
            }`}
          >
            {seniorAutoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{seniorAutoSpeak ? t.autoSpeakShortOn : t.autoSpeakShortOff}</span>
          </button>

          {/* Voice / Talk Live Button */}
          <button
            type="button"
            onClick={onOpenVoiceDrawer}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-emerald-800"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>{serverAvailable && aiConfigured ? t.talkLiveBtn : t.voiceHelpBtn}</span>
          </button>
        </div>
      </div>

      {/* Direct Gemini Input + Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (prompt.trim()) void runDirectQuery({ transcript: prompt.trim() });
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={t.directGeminiPlaceholder}
          aria-label={t.directGeminiPlaceholder}
          className="flex-1 min-h-[48px] px-4 rounded-2xl border-2 border-slate-300 focus:border-slate-900 focus:outline-none text-base text-slate-900"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void toggleMic()}
            aria-label={recording ? t.listeningSpeakNow : t.tapToSpeak}
            className={`min-h-[48px] min-w-[48px] px-4 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 border-2 transition-colors ${
              recording
                ? 'bg-red-600 text-white border-red-600'
                : 'bg-slate-50 text-slate-900 border-slate-300 hover:border-slate-900'
            }`}
          >
            {recording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span className="sm:hidden">{recording ? t.stopReading : t.tapToSpeak}</span>
          </button>

          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="min-h-[48px] flex-1 sm:flex-initial px-5 rounded-2xl bg-slate-900 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{t.directAskBtn}</span>
          </button>
        </div>
      </form>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {[t.voiceBarQuick3, t.voiceBarQuick1, t.voiceBarQuick2].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setPrompt(q);
              void runDirectQuery({ transcript: q });
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 hover:border-slate-900 text-left"
          >
            {q}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm font-medium text-slate-900">
          {errorMsg}
        </div>
      )}

      {reply && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-base font-semibold text-slate-900 leading-relaxed flex-1 min-w-[200px]">
            {reply}
          </p>
          <button
            type="button"
            onClick={() => {
              if (speaking) {
                stopSpeaking();
                setSpeaking(false);
              } else {
                void speakText(reply, lang, {
                  speed: voiceSpeed,
                  onStart: () => setSpeaking(true),
                  onEnd: () => setSpeaking(false),
                });
              }
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-900 bg-white text-slate-900 text-sm font-bold inline-flex items-center gap-1.5 shrink-0 hover:bg-slate-100"
          >
            {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{speaking ? t.stopReading : t.readAloud}</span>
          </button>
        </div>
      )}
    </section>
  );
};
