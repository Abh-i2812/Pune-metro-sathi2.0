import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  Navigation,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ComputedRoute, Lang, LocationAnalysisResult } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { voiceNavigateWithFallback, type AppDataBundle } from '../utils/appClient';
import { LiveGeminiSession, type LiveClientAction } from '../utils/liveGeminiClient';
import { startSpeechCapture, type SpeechCaptureHandle } from '../utils/speechCapture';
import { speakText, stopSpeaking, type VoiceSpeed } from '../utils/voicePlayer';

interface VoiceAssistantDrawerProps {
  open: boolean;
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
  onClose: () => void;
  onApplyRoute: (route: ComputedRoute) => void;
  onRequestLocate: () => void;
  onOpenMap: (stationId?: string | null) => void;
  onOpenTicketHelp: () => void;
  onOpenEmergency: () => void;
}

const SAMPLE_PROMPTS: Record<Lang, string[]> = {
  en: [
    'Which metro station is nearest to me?',
    'Take me from District Court to Swargate',
    'How do I go from Aundh to Pune Railway Station?',
    'My ticket gate did not open',
  ],
  mr: [
    'माझ्या सर्वात जवळचे मेट्रो स्टेशन कोणते?',
    'जिल्हा न्यायालय ते स्वारगेट मार्ग सांगा',
    'औंध ते पुणे रेल्वे स्टेशन कसे जायचे?',
    'माझा तिकीट गेट उघडला नाही',
  ],
  hi: [
    'मेरे सबसे नजदीक कौन सा मेट्रो स्टेशन है?',
    'जिला न्यायालय से स्वारगेट का रास्ता बताएं',
    'औंध से पुणे रेलवे स्टेशन कैसे जाएं?',
    'मेरा टिकट गेट नहीं खुला',
  ],
};

export const VoiceAssistantDrawer: React.FC<VoiceAssistantDrawerProps> = ({
  open,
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
  onClose,
  onApplyRoute,
  onRequestLocate,
  onOpenMap,
  onOpenTicketHelp,
  onOpenEmergency,
}) => {
  const [queryText, setQueryText] = useState('');
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [replyText, setReplyText] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [resolvedRoute, setResolvedRoute] = useState<ComputedRoute | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [liveInputText, setLiveInputText] = useState('');
  const [liveOutputText, setLiveOutputText] = useState('');

  const captureRef = useRef<SpeechCaptureHandle | null>(null);
  const liveSessionRef = useRef<LiveGeminiSession | null>(null);

  const stopLiveVoice = () => {
    if (liveSessionRef.current) {
      liveSessionRef.current.disconnect();
      liveSessionRef.current = null;
    }
    setLiveStatus('idle');
  };

  useEffect(() => {
    if (!open) {
      stopLiveVoice();
      if (captureRef.current) {
        captureRef.current.stop();
        captureRef.current = null;
      }
      setRecording(false);
    }
    return () => {
      stopLiveVoice();
    };
  }, [open]);

  if (!open) return null;

  const handleLiveAction = (action: LiveClientAction) => {
    if (action.type === 'route') {
      setResolvedRoute(action.route);
      onApplyRoute(action.route);
    } else if (action.type === 'map') {
      onOpenMap(action.stationId);
    } else if (action.type === 'help') {
      onOpenTicketHelp();
    } else if (action.type === 'emergency') {
      onOpenEmergency();
    }
  };

  const toggleLiveVoice = async () => {
    if (liveStatus !== 'idle') {
      stopLiveVoice();
      return;
    }

    if (!serverAvailable || !aiConfigured) {
      setErrorMsg(
        lang === 'mr'
          ? 'थेट जेमिनी कॉलसाठी सर्व्हरवर GEMINI_API_KEY आवश्यक आहे. तुम्ही खाली "बोलण्यासाठी टॅप करा" किंवा टाइप करून विचारू शकता.'
          : lang === 'hi'
            ? 'लाइव कॉल के लिए सर्वर पर GEMINI_API_KEY आवश्यक है। आप नीचे "बोलने के लिए टैप करें" या टाइप करके पूछ सकते हैं।'
            : 'Live two-way Gemini voice requires a backend server with GEMINI_API_KEY. Use Tap to Speak or type your question below.'
      );
      return;
    }

    setErrorMsg(null);
    stopSpeaking();
    setSpeaking(false);
    setLiveInputText('');
    setLiveOutputText('');

    const session = new LiveGeminiSession();
    liveSessionRef.current = session;

    await session.connect(lang, currentStationId, {
      onStatusChange: (status) => {
        if (status === 'connecting') setLiveStatus('connecting');
        else if (status === 'connected') setLiveStatus('connected');
        else setLiveStatus('idle');
      },
      onInputTranscript: (txt) => {
        setLiveInputText((prev) => `${prev} ${txt}`.trim());
      },
      onOutputTranscript: (txt) => {
        setLiveOutputText((prev) => `${prev} ${txt}`.trim());
      },
      onAction: handleLiveAction,
      onError: (msg) => {
        setErrorMsg(msg);
        setLiveStatus('idle');
      },
    });
  };

  const submitVoicePayload = async (payload: {
    transcript?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setLoading(true);
    setErrorMsg(null);
    setResolvedRoute(null);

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

      if (data.transcript) setTranscript(data.transcript);
      if (data.intent === 'locate' && !data.fromStationId) {
        onRequestLocate();
        onClose();
        return;
      }
      if (data.replyText) {
        setReplyText(data.replyText);
        void speakText(data.replyText, lang, {
          speed: voiceSpeed,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
        });
      }
      if (data.route) {
        setResolvedRoute(data.route);
      } else if (data.intent === 'map') {
        onOpenMap();
      } else if (data.intent === 'help') {
        onOpenTicketHelp();
      } else if (data.intent === 'emergency') {
        onOpenEmergency();
      }
    } catch {
      setErrorMsg('Could not process voice request.');
    } finally {
      setLoading(false);
    }
  };

  const toggleRecording = async () => {
    if (recording && captureRef.current) {
      captureRef.current.stop();
      captureRef.current = null;
      setRecording(false);
      return;
    }

    if (liveStatus !== 'idle') {
      stopLiveVoice();
    }
    setErrorMsg(null);
    stopSpeaking();

    const handle = await startSpeechCapture({
      lang,
      preferBrowserRecognition: !aiConfigured,
      onTranscript: (txt) => {
        setQueryText(txt);
        void submitVoicePayload({ transcript: txt });
      },
      onAudio: (audioBase64, mimeType) => {
        void submitVoicePayload({ audioBase64, mimeType });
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
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.voiceDrawerTitle}
    >
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.voiceDrawerTitle}</h2>
            <p className="text-sm text-slate-600 mt-1">{t.voiceDrawerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopLiveVoice();
              stopSpeaking();
              onClose();
            }}
            aria-label={t.closeBtn}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Talk Live Two-Way Gemini Voice Call */}
        {serverAvailable && aiConfigured && (
          <button
            type="button"
            onClick={() => void toggleLiveVoice()}
            className={`w-full min-h-[68px] px-4 py-3 rounded-2xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 transition-colors ${
              liveStatus === 'connected'
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : liveStatus === 'connecting'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {liveStatus === 'connecting' ? (
              <Loader2 className="w-6 h-6 animate-spin shrink-0" />
            ) : liveStatus === 'connected' ? (
              <PhoneOff className="w-6 h-6 shrink-0" />
            ) : (
              <PhoneCall className="w-6 h-6 shrink-0" />
            )}
            <span>
              {liveStatus === 'connecting'
                ? t.liveConnecting
                : liveStatus === 'connected'
                  ? t.stopLiveBtn
                  : t.talkLiveBtn}
            </span>
          </button>
        )}

        {liveStatus === 'connected' && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
            <div className="text-sm font-bold text-emerald-900">{t.liveConnectedHint}</div>
            {liveInputText && (
              <div className="text-sm text-slate-800">
                <span className="font-bold">{t.youSaidLabel}: </span>
                {liveInputText}
              </div>
            )}
            {liveOutputText && (
              <div className="text-base font-semibold text-slate-900">
                <span className="font-bold">{t.geminiRepliedLabel}: </span>
                {liveOutputText}
              </div>
            )}
          </div>
        )}

        {/* Voice Speed & Senior Auto-Speak Controls */}
        <div className="grid grid-cols-1 gap-3">
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-900">{t.voiceSpeedLabel}</span>
            <div className="flex gap-2" role="group" aria-label={t.voiceSpeedLabel}>
              {(['slow', 'normal'] as VoiceSpeed[]).map((spd) => {
                const active = voiceSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onChangeVoiceSpeed(spd)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-300 hover:border-slate-900'
                    }`}
                  >
                    {spd === 'slow' ? t.voiceSpeedSlow : t.voiceSpeedNormal}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSeniorAutoSpeak}
            aria-pressed={seniorAutoSpeak}
            className={`w-full min-h-[56px] p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
              seniorAutoSpeak
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-900 border-slate-300'
            }`}
          >
            <div className="flex items-center gap-3">
              {seniorAutoSpeak ? <Volume2 className="w-6 h-6 shrink-0" /> : <VolumeX className="w-6 h-6 shrink-0" />}
              <div>
                <div className="font-bold text-base">{t.seniorVoiceMode}</div>
                <div className={`text-sm ${seniorAutoSpeak ? 'text-slate-300' : 'text-slate-600'}`}>
                  {t.seniorVoiceDesc}
                </div>
              </div>
            </div>
            <span className="text-sm font-bold shrink-0">
              {seniorAutoSpeak ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* One-Shot Tap-to-Speak Microphone Button */}
        <button
          type="button"
          onClick={() => void toggleRecording()}
          className={`w-full min-h-[60px] rounded-2xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 border-2 transition-colors ${
            recording
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-white text-slate-900 border-slate-900 hover:bg-slate-100'
          }`}
        >
          {recording ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          <span>{recording ? t.listeningSpeakNow : t.tapToSpeak}</span>
        </button>

        {/* Quick one-tap voice questions */}
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PROMPTS[lang].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQueryText(sample);
                void submitVoicePayload({ transcript: sample });
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800 text-left hover:bg-slate-100"
            >
              {sample}
            </button>
          ))}
        </div>

        {/* Text input fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (queryText.trim()) void submitVoicePayload({ transcript: queryText.trim() });
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t.voiceTypePlaceholder}
            aria-label={t.voiceTypePlaceholder}
            className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 text-base text-slate-900"
          />
          <button
            type="submit"
            disabled={loading || !queryText.trim()}
            aria-label={t.askVoiceBtn}
            className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>

        {loading && (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-100 text-slate-900 font-semibold">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>{t.explainingRoute}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-slate-900">
            {errorMsg}
          </div>
        )}

        {replyText && !loading && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            {transcript && (
              <div className="text-xs text-slate-500">“{transcript}”</div>
            )}
            <p className="text-lg font-semibold text-slate-900 leading-relaxed">{replyText}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (speaking) {
                    stopSpeaking();
                    setSpeaking(false);
                  } else {
                    void speakText(replyText, lang, {
                      speed: voiceSpeed,
                      onStart: () => setSpeaking(true),
                      onEnd: () => setSpeaking(false),
                    });
                  }
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-900 text-slate-900 font-bold inline-flex items-center gap-2"
              >
                {speaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                {speaking ? t.stopReading : t.readAloud}
              </button>

              {resolvedRoute && (
                <button
                  type="button"
                  onClick={() => {
                    stopLiveVoice();
                    stopSpeaking();
                    onApplyRoute(resolvedRoute);
                    onClose();
                  }}
                  className="min-h-[48px] flex-1 px-4 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center justify-center gap-2"
                >
                  <Navigation className="w-5 h-5" />
                  {t.openResolvedRoute}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
