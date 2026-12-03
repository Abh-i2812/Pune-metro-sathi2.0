import React, { useState } from 'react';
import { ArrowLeftRight, CheckSquare, Compass, Volume2, VolumeX } from 'lucide-react';
import type { Lang } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { speakText, stopSpeaking } from '../utils/voicePlayer';

interface QuickUserGuideProps {
  lang: Lang;
  t: Translations;
  onStartPlanning: () => void;
  onOpenMap: () => void;
  onOpenVoice: () => void;
}

export const QuickUserGuide: React.FC<QuickUserGuideProps> = ({
  lang,
  t,
  onStartPlanning,
  onOpenMap,
  onOpenVoice,
}) => {
  const [speaking, setSpeaking] = useState(false);

  const fullGuideSpeech = `${t.guideTitle}. ${t.guideCard1Title}: ${t.guideCard1Body} ${t.guideCard2Title}: ${t.guideCard2Body} ${t.guideCard3Title}: ${t.guideCard3Body} ${t.guideCard4Title}: ${t.guideCard4Body}`;

  const toggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else {
      void speakText(fullGuideSpeech, lang, {
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.guideTitle}</h1>
          <p className="text-base text-slate-600 mt-1">{t.guideSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={toggleSpeak}
          className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-2 hover:bg-slate-800"
        >
          {speaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          <span>{speaking ? t.stopReading : t.readAloud}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900">
            <Compass className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{t.guideCard1Title}</h2>
          <p className="text-base text-slate-700 leading-relaxed">{t.guideCard1Body}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{t.guideCard2Title}</h2>
          <p className="text-base text-slate-700 leading-relaxed">{t.guideCard2Body}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900">
            <Volume2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{t.guideCard3Title}</h2>
          <p className="text-base text-slate-700 leading-relaxed">{t.guideCard3Body}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900">
            <CheckSquare className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{t.guideCard4Title}</h2>
          <p className="text-base text-slate-700 leading-relaxed">{t.guideCard4Body}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={onStartPlanning}
          className="min-h-[52px] px-6 py-3 rounded-xl bg-slate-900 text-white font-bold text-base hover:bg-slate-800"
        >
          {t.navPlan}
        </button>
        <button
          type="button"
          onClick={onOpenMap}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-slate-900 text-slate-900 font-bold text-base hover:bg-slate-100"
        >
          {t.navMap}
        </button>
        <button
          type="button"
          onClick={onOpenVoice}
          className="min-h-[52px] px-6 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-base hover:bg-slate-100"
        >
          {t.voiceHelpBtn}
        </button>
      </div>
    </div>
  );
};
