import React, { useState } from 'react';
import { Check, KeyRound, Trash2, X } from 'lucide-react';
import type { Lang } from '../types/metro';
import { getBrowserGeminiKey, setBrowserGeminiKey } from '../utils/appClient';

interface SettingsModalProps {
  open: boolean;
  lang: Lang;
  mode: 'server' | 'static' | 'cached';
  serverAiConfigured: boolean;
  onClose: () => void;
  onKeyChanged: () => void;
}

const COPY: Record<
  Lang,
  {
    title: string;
    modeLabel: string;
    modeServer: string;
    modeStatic: string;
    modeCached: string;
    keyLabel: string;
    keyHint: string;
    save: string;
    saved: string;
    clear: string;
    close: string;
  }
> = {
  en: {
    title: 'App Mode & Optional Gemini Key',
    modeLabel: 'Connection mode',
    modeServer: 'Local Express Server',
    modeStatic: 'Static / GitHub Pages (Offline-ready)',
    modeCached: 'Offline Cached Mode',
    keyLabel: 'Browser Gemini API Key (optional)',
    keyHint:
      'Route planning, maps, emergency numbers, and browser voice read-aloud work without a key. Add a Gemini API key here only if you want AI photo reading on static hosting (saved only in your browser).',
    save: 'Save Key',
    saved: 'Saved',
    clear: 'Clear Key',
    close: 'Close',
  },
  mr: {
    title: 'अ‍ॅप स्थिती व पर्यायी जेमिनी की',
    modeLabel: 'कनेक्शन स्थिती',
    modeServer: 'स्थानिक सर्व्हर',
    modeStatic: 'स्टॅटिक / ऑफलाइन तयार',
    modeCached: 'ऑफलाइन जतन केलेली स्थिती',
    keyLabel: 'ब्राउझर जेमिनी API की (ऐच्छिक)',
    keyHint:
      'मार्ग शोध, नकाशा, आपत्कालीन क्रमांक आणि आवाज वाचन की शिवाय चालतात. फोटो वाचनासाठी हवी असल्यास की येथे जतन करू शकता.',
    save: 'जतन करा',
    saved: 'जतन झाले',
    clear: 'काढा',
    close: 'बंद करा',
  },
  hi: {
    title: 'ऐप मोड और वैकल्पिक जेमिनी कुंजी',
    modeLabel: 'कनेक्शन मोड',
    modeServer: 'लोकल सर्वर',
    modeStatic: 'स्टैटिक / ऑफलाइन तैयार',
    modeCached: 'ऑफलाइन सेव मोड',
    keyLabel: 'ब्राउज़र जेमिनी API कुंजी (वैकल्पिक)',
    keyHint:
      'रूट प्लानिंग, मैप, इमरजेंसी नंबर और आवाज़ बिना कुंजी के काम करते हैं। स्टैटिक होस्टिंग पर फोटो पढ़ने के लिए यहाँ अपनी कुंजी सहेज सकते हैं।',
    save: 'सहेजें',
    saved: 'सहेजा गया',
    clear: 'हटाएं',
    close: 'बंद करें',
  },
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  lang,
  mode,
  serverAiConfigured,
  onClose,
  onKeyChanged,
}) => {
  const [keyInput, setKeyInput] = useState(() => getBrowserGeminiKey());
  const [savedFlag, setSavedFlag] = useState(false);

  if (!open) return null;

  const c = COPY[lang];
  const modeText =
    mode === 'server' ? c.modeServer : mode === 'cached' ? c.modeCached : c.modeStatic;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={c.title}
    >
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-extrabold text-slate-900">{c.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.close}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm space-y-1">
          <div className="font-bold text-slate-700">{c.modeLabel}</div>
          <div className="font-extrabold text-slate-900">{modeText}</div>
          {mode === 'server' && (
            <div className="text-xs text-slate-600">
              Server Gemini API: {serverAiConfigured ? 'Configured' : 'Not set (local fallback active)'}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-bold text-slate-900">
            {c.keyLabel}
            <input
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                setSavedFlag(false);
              }}
              placeholder="AIza..."
              className="mt-1.5 w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </label>
          <p className="text-xs text-slate-600 leading-relaxed">{c.keyHint}</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setBrowserGeminiKey(keyInput);
              setSavedFlag(true);
              onKeyChanged();
            }}
            className="min-h-[46px] flex-1 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800"
          >
            {savedFlag && <Check className="w-4 h-4" />}
            <span>{savedFlag ? c.saved : c.save}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setKeyInput('');
              setBrowserGeminiKey('');
              setSavedFlag(false);
              onKeyChanged();
            }}
            aria-label={c.clear}
            className="min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5 hover:bg-slate-100"
          >
            <Trash2 className="w-4 h-4" />
            <span>{c.clear}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
