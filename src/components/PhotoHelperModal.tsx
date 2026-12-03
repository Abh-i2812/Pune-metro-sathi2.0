import React, { useMemo, useRef, useState } from 'react';
import { Camera, Check, Loader2, RefreshCw, Search, X } from 'lucide-react';
import type { Lang } from '../types/metro';
import type { Translations } from '../i18n/translations';
import {
  locatePhotoWithFallback,
  type AppDataBundle,
  type LocatePhotoResponse,
} from '../utils/appClient';
import { searchStations } from '../utils/routeEngine';

interface PhotoHelperModalProps {
  open: boolean;
  bundle: AppDataBundle;
  mode: 'board' | 'surroundings';
  lang: Lang;
  t: Translations;
  onClose: () => void;
  onConfirmStation: (stationId: string, guidanceSteps?: string[]) => void;
}

/**
 * Resizes large camera images in-browser so uploads never exceed JSON body limits.
 */
async function compressImageDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  if (file.size <= 1_200_000) {
    return { dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' };
  }

  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.82),
        mimeType: 'image/jpeg',
      });
    };
    img.onerror = () => resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
    img.src = rawDataUrl;
  });
}

export const PhotoHelperModal: React.FC<PhotoHelperModalProps> = ({
  open,
  bundle,
  mode,
  lang,
  t,
  onClose,
  onConfirmStation,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LocatePhotoResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualQuery, setManualQuery] = useState('');

  const manualMatches = useMemo(
    () => (manualQuery.trim() ? searchStations(bundle.stations.stations, manualQuery).slice(0, 6) : []),
    [bundle.stations.stations, manualQuery]
  );

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setResult(null);
    setLoading(true);

    try {
      const { dataUrl, mimeType } = await compressImageDataUrl(file);
      setPreviewUrl(dataUrl);
      const data = await locatePhotoWithFallback(bundle, dataUrl, mimeType, lang, mode);
      setResult(data);
      if (data.error) {
        setErrorMsg(data.error);
      }
    } catch {
      setErrorMsg(t.photoNotSure);
    } finally {
      setLoading(false);
    }
  };

  const resetPhoto = () => {
    setPreviewUrl(null);
    setResult(null);
    setErrorMsg(null);
    setManualQuery('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'board' ? t.photoBoardBtn : t.imLostBtn}
    >
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'board' ? t.photoBoardBtn : t.imLostBtn}
          </h2>
          <button
            type="button"
            onClick={() => {
              resetPhoto();
              onClose();
            }}
            aria-label={t.closeBtn}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-base text-slate-700">{t.photoPickHint}</p>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
          id="station-photo-input"
        />

        {!previewUrl && (
          <label
            htmlFor="station-photo-input"
            className="min-h-[140px] border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center gap-3 p-6 cursor-pointer hover:bg-slate-50 text-slate-900"
          >
            <Camera className="w-10 h-10 text-slate-900" />
            <span className="text-lg font-bold">{t.photoUploadLabel}</span>
          </label>
        )}

        {previewUrl && (
          <div className="space-y-3">
            <img
              src={previewUrl}
              alt="Station board preview"
              className="w-full max-h-56 object-contain rounded-xl bg-slate-100 border border-slate-200"
            />
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-100 text-slate-900 font-semibold">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>{t.photoReading}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-slate-900 space-y-3">
            <p className="font-bold text-sm">{errorMsg}</p>
            <button
              type="button"
              onClick={resetPhoto}
              className="min-h-[44px] w-full rounded-xl border border-slate-900 text-slate-900 font-semibold inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              {t.photoTryAgainBtn}
            </button>
          </div>
        )}

        {result && !loading && !errorMsg && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            {result.matched_station_id ? (
              <>
                <div className="text-sm font-semibold text-emerald-700">
                  {Math.round(result.confidence * 100)}% match
                </div>
                <div className="text-xl font-bold text-slate-900">
                  {result.matched_station_name}
                </div>
                {result.evidence && (
                  <p className="text-sm text-slate-700">{result.evidence}</p>
                )}
                {result.guidance_steps && result.guidance_steps.length > 0 && (
                  <ol className="list-decimal pl-5 space-y-1 text-base text-slate-800">
                    {result.guidance_steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                )}
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = result.matched_station_id!;
                      const steps = result.guidance_steps;
                      resetPhoto();
                      onConfirmStation(id, steps);
                    }}
                    className="min-h-[48px] flex-1 px-4 py-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Check className="w-5 h-5" />
                    {t.photoConfirmBtn}
                  </button>
                  <button
                    type="button"
                    onClick={resetPhoto}
                    className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 text-slate-800 font-semibold"
                  >
                    {t.photoTryAgainBtn}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg font-bold text-slate-900">{t.photoNotSure}</p>
                {result.evidence && (
                  <p className="text-sm text-slate-700">{result.evidence}</p>
                )}
                <button
                  type="button"
                  onClick={resetPhoto}
                  className="min-h-[48px] w-full rounded-xl bg-slate-900 text-white font-bold inline-flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  {t.photoTryAgainBtn}
                </button>
              </>
            )}
          </div>
        )}

        {/* Quick manual type-to-match fallback (useful when sign is blurry or no API key) */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder={t.searchStationPlaceholder}
              aria-label={t.searchStationPlaceholder}
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>
          {manualMatches.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {manualMatches.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    resetPhoto();
                    onConfirmStation(s.id);
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-left text-sm font-semibold text-slate-900 hover:border-slate-900"
                >
                  {s.name[lang]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
