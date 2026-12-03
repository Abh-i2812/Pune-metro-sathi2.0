import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Phone } from 'lucide-react';
import type { EmergencyFile, Lang, StationsFile } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { emergencyGuideWithFallback, type AppDataBundle } from '../utils/appClient';

interface EmergencyViewProps {
  bundle: AppDataBundle;
  emergencyData: EmergencyFile;
  stationsData: StationsFile;
  lang: Lang;
  t: Translations;
  currentStationId: string | null;
}

interface EmergencyGuideResult {
  category: string;
  first_action: string;
  approved_steps: string[];
  operator_script: string[];
  disclaimer: string;
}

export const EmergencyView: React.FC<EmergencyViewProps> = ({
  bundle,
  emergencyData,
  stationsData,
  lang,
  t,
  currentStationId,
}) => {
  const [stationId, setStationId] = useState(currentStationId || 'civil-court');
  const [platform, setPlatform] = useState('');
  const [situationText, setSituationText] = useState('');
  const [loading, setLoading] = useState(false);
  const [guideResult, setGuideResult] = useState<EmergencyGuideResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (currentStationId) {
      setStationId(currentStationId);
    }
  }, [currentStationId]);

  const primary112 = emergencyData.numbers.find((n) => n.number === '112') ?? emergencyData.numbers[0];
  const otherNumbers = emergencyData.numbers.filter((n) => n.number !== '112');

  const handleGetGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!situationText.trim()) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const data = await emergencyGuideWithFallback(
        bundle,
        situationText,
        stationId,
        platform,
        lang
      );
      setGuideResult(data);
    } catch {
      setErrorMsg('Call 112 now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Call 112 First — always top-most */}
      <div className="bg-red-700 text-white rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-red-100">
          <AlertTriangle className="w-5 h-5" />
          <span>{t.emergencyTitle} · {t.verifiedBadge}: {emergencyData.verifiedDate}</span>
        </div>
        <a
          href={`tel:${primary112.number}`}
          className="min-h-[64px] w-full rounded-xl bg-white text-red-800 font-extrabold text-xl flex items-center justify-center gap-3 shadow-sm hover:bg-red-50"
        >
          <Phone className="w-6 h-6" />
          <span>{t.call112Now}</span>
        </a>
        <p className="text-sm text-red-50">{t.demoNotice}</p>
      </div>

      {/* Tap-to-Call Verified Numbers */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <p className="text-sm text-slate-600">{emergencyData.disclaimer[lang]}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {otherNumbers.map((num) => (
            <a
              key={num.id}
              href={`tel:${num.number}`}
              className="min-h-[56px] p-3.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-3"
            >
              <span className="text-base font-bold text-slate-900">{num.name[lang]}</span>
              <span className="text-base font-extrabold text-slate-900 tabular-nums shrink-0 inline-flex items-center gap-1.5">
                <Phone className="w-4 h-4" />
                {num.display || num.number}
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* Metro Emergency Buttons */}
      <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 space-y-1">
        <h2 className="text-base font-bold text-slate-900">{t.metroEmergencyButtonsTitle}</h2>
        <p className="text-base text-slate-700">{emergencyData.metroButtonsInfo[lang]}</p>
      </div>

      {/* Approved Category Emergency Guide */}
      <form onSubmit={handleGetGuide} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t.describeEmergencyLabel}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            aria-label="Current station"
            className="min-h-[48px] px-3 rounded-xl border border-slate-300 text-base text-slate-900 bg-white"
          >
            {stationsData.stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name[lang]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            placeholder="Platform / Concourse (optional)"
            aria-label="Platform or area"
            className="min-h-[48px] px-3 rounded-xl border border-slate-300 text-base text-slate-900"
          />
        </div>
        <textarea
          rows={2}
          value={situationText}
          onChange={(e) => setSituationText(e.target.value)}
          placeholder="e.g. Someone fainted on the platform / Stuck in lift..."
          aria-label={t.describeEmergencyLabel}
          className="w-full p-3 rounded-xl border border-slate-300 text-base text-slate-900"
        />
        <button
          type="submit"
          disabled={loading || !situationText.trim()}
          className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {t.getEmergencyStepsBtn}
        </button>

        {errorMsg && <p className="text-sm font-bold text-red-700">{errorMsg}</p>}

        {guideResult && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-lg font-extrabold text-red-700">{guideResult.first_action}</div>
            <ol className="list-decimal pl-5 space-y-1.5 text-base text-slate-900">
              {guideResult.approved_steps.map((st, i) => (
                <li key={i}>{st}</li>
              ))}
            </ol>
            <div className="p-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-800 space-y-1">
              {guideResult.operator_script.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
            <p className="text-xs text-slate-500">{guideResult.disclaimer}</p>
          </div>
        )}
      </form>
    </div>
  );
};
