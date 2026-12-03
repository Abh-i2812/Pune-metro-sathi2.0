import stationsJson from '../../data/stations.json';
import transfersJson from '../../data/transfers.json';
import contactsJson from '../../data/contacts.json';
import emergencyJson from '../../data/emergency.json';
import civilCourtJson from '../../data/civil_court.json';
import type {
  ComputedRoute,
  ContactsFile,
  EmergencyFile,
  Lang,
  LocationAnalysisResult,
  StationsFile,
  TransfersFile,
} from '../types/metro';
import {
  ASK_STAFF_TEXT,
  NOT_SURE_PHOTO_TEXT,
  analyzeLocationAndOptions,
  buildDeterministicRouteSummary,
  computeRoute,
  resolveLocalEmergencyGuide,
  resolveLocalVoiceQuery,
  type EmergencyGuidePayload,
} from './routeEngine';

export interface AppDataBundle {
  stations: StationsFile;
  transfers: TransfersFile;
  contacts: ContactsFile;
  emergency: EmergencyFile;
  civilCourt?: Record<string, unknown>;
}

export interface LocatePhotoResponse {
  matched_station_id: string | null;
  matched_station_name?: string;
  matched_exit_id?: string | null;
  confidence: number;
  evidence: string;
  next_question: string;
  guidance_steps?: string[];
  error?: string;
}

export interface VoiceNavigateResponse {
  transcript?: string;
  intent: 'route' | 'map' | 'help' | 'emergency' | 'locate' | 'clarify';
  fromStationId: string | null;
  toStationId: string | null;
  route: ComputedRoute | null;
  replyText: string;
  error?: string;
}

export type DetectedCoordsResult =
  | { ok: true; lat: number; lng: number; source: 'gps' | 'network' }
  | { ok: false; reason: 'denied' | 'timeout' | 'unavailable' | 'insecure' };

function getPositionPromise(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function fetchIpApproxCoords(): Promise<{ lat: number; lng: number } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch('https://ipwho.is/', { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      success?: boolean;
      latitude?: number;
      longitude?: number;
    };
    if (
      data.success !== false &&
      typeof data.latitude === 'number' &&
      typeof data.longitude === 'number' &&
      Number.isFinite(data.latitude) &&
      Number.isFinite(data.longitude)
    ) {
      return { lat: data.latitude, lng: data.longitude };
    }
  } catch {
    // ignore network/CORS failures
  }
  return null;
}

/**
 * Multi-stage location detector:
 * 1) High-accuracy GPS (6s timeout)
 * 2) Low-accuracy Wi-Fi/Network browser geolocation (10s timeout)
 * 3) IP-based approximate coordinates if device GPS is unavailable/timed out
 */
export async function detectCurrentCoordinates(): Promise<DetectedCoordsResult> {
  if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
    const net = await fetchIpApproxCoords();
    if (net) return { ok: true, ...net, source: 'network' };
    return { ok: false, reason: 'insecure' };
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    const net = await fetchIpApproxCoords();
    if (net) return { ok: true, ...net, source: 'network' };
    return { ok: false, reason: 'unavailable' };
  }

  try {
    const pos = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 6000,
      maximumAge: 60000,
    });
    return { ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude, source: 'gps' };
  } catch (err) {
    const geoErr = err as GeolocationPositionError | undefined;
    if (geoErr?.code === 1) {
      // Explicit permission denied — respect user's privacy choice
      return { ok: false, reason: 'denied' };
    }

    // Retry with Wi-Fi / cell-tower accuracy (fixes Windows/desktop and indoor timeouts)
    try {
      const fallbackPos = await getPositionPromise({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      });
      return {
        ok: true,
        lat: fallbackPos.coords.latitude,
        lng: fallbackPos.coords.longitude,
        source: 'gps',
      };
    } catch (err2) {
      const geoErr2 = err2 as GeolocationPositionError | undefined;
      if (geoErr2?.code === 1) {
        return { ok: false, reason: 'denied' };
      }

      const net = await fetchIpApproxCoords();
      if (net) {
        return { ok: true, ...net, source: 'network' };
      }

      return {
        ok: false,
        reason: geoErr2?.code === 3 ? 'timeout' : 'unavailable',
      };
    }
  }
}

export const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';
export const STORAGE_DATA_KEY = 'pms_cached_data_v1';
export const STORAGE_BROWSER_KEY = 'pms_browser_gemini_key_v1';

const BUNDLED_DATA: AppDataBundle = {
  stations: stationsJson as unknown as StationsFile,
  transfers: transfersJson as unknown as TransfersFile,
  contacts: contactsJson as unknown as ContactsFile,
  emergency: emergencyJson as unknown as EmergencyFile,
  civilCourt: civilCourtJson as unknown as Record<string, unknown>,
};

export function getBundledData(): AppDataBundle {
  return BUNDLED_DATA;
}

export function getBrowserGeminiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(STORAGE_BROWSER_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setBrowserGeminiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_BROWSER_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_BROWSER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function getBrowserAiClient() {
  const key = getBrowserGeminiKey();
  if (!key) return null;
  const { GoogleGenAI, Type } = await import('@google/genai');
  return { ai: new GoogleGenAI({ apiKey: key }), Type };
}

export async function fetchServerCapabilities(): Promise<{
  aiConfigured: boolean;
  mode: 'server' | 'static';
}> {
  if (IS_STATIC_MODE) {
    return { aiConfigured: Boolean(getBrowserGeminiKey()), mode: 'static' };
  }
  try {
    const resp = await fetch('/api/capabilities');
    if (resp.ok) {
      const data = (await resp.json()) as { aiConfigured?: boolean };
      return {
        aiConfigured: Boolean(data.aiConfigured || getBrowserGeminiKey()),
        mode: 'server',
      };
    }
  } catch {
    // static / offline fallback
  }
  return { aiConfigured: Boolean(getBrowserGeminiKey()), mode: 'static' };
}

export async function loadAppDataBundle(): Promise<{
  bundle: AppDataBundle;
  mode: 'server' | 'static' | 'cached';
}> {
  if (!IS_STATIC_MODE) {
    try {
      const res = await fetch('/api/data');
      if (res.ok) {
        const bundle = (await res.json()) as AppDataBundle;
        try {
          localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(bundle));
        } catch {
          // ignore quota error
        }
        return { bundle, mode: 'server' };
      }
    } catch {
      // fall through to cached or bundled data
    }
  }

  try {
    const cached = localStorage.getItem(STORAGE_DATA_KEY);
    if (cached && !IS_STATIC_MODE) {
      return { bundle: JSON.parse(cached) as AppDataBundle, mode: 'cached' };
    }
  } catch {
    // ignore invalid cache
  }

  return { bundle: BUNDLED_DATA, mode: 'static' };
}

export async function computeRouteWithFallback(
  bundle: AppDataBundle,
  fromId: string,
  toId: string,
  lang: Lang,
  arriveBy?: string
): Promise<{ route: ComputedRoute | null; fromServer: boolean }> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: fromId, to: toId, lang, arriveBy }),
      });
      if (resp.ok) {
        const payload = (await resp.json()) as { route: ComputedRoute };
        return { route: payload.route, fromServer: true };
      }
    } catch {
      // fall back locally
    }
  }

  return {
    route: computeRoute(bundle.stations, bundle.transfers, fromId, toId, lang, arriveBy),
    fromServer: false,
  };
}

export async function analyzeLocationWithFallback(
  bundle: AppDataBundle,
  lat: number,
  lng: number,
  lang: Lang,
  source: 'gps' | 'network' | 'area' = 'gps'
): Promise<LocationAnalysisResult> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/locate-gps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng, lang }),
      });
      if (resp.ok) {
        const res = (await resp.json()) as LocationAnalysisResult;
        return { ...res, userCoords: { lat, lng, source } };
      }
    } catch {
      // fall back locally
    }
  }
  const local = analyzeLocationAndOptions(bundle.stations, bundle.transfers, lat, lng, lang);
  return { ...local, userCoords: { lat, lng, source } };
}

export async function describeRouteWithFallback(
  route: ComputedRoute,
  lang: Lang
): Promise<string> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/describe-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route, lang }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { summary?: string };
        if (data.summary) return data.summary;
      }
    } catch {
      // try browser key or deterministic fallback
    }
  }

  const browserAi = await getBrowserAiClient();
  if (browserAi) {
    try {
      const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';
      const resp = await browserAi.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Summarize this Pune Metro route in ${langName} in 3 to 5 short numbered steps. Use ONLY the provided data and never invent platforms or exits:\n${JSON.stringify(
          {
            from: route.fromStation.name[lang],
            to: route.toStation.name[lang],
            steps: route.steps.map((s) => ({
              title: s.title,
              instruction: s.instruction,
              platformText: s.platformText,
              exitText: s.exitText,
            })),
          }
        )}`,
      });
      const text = (resp.text ?? '').trim();
      if (text) return text;
    } catch {
      // fall back to deterministic summary
    }
  }

  return buildDeterministicRouteSummary(route, lang);
}

export async function voiceNavigateWithFallback(
  bundle: AppDataBundle,
  payload: {
    transcript?: string;
    audioBase64?: string;
    mimeType?: string;
  },
  lang: Lang,
  currentStationId: string | null,
  locationAnalysis?: LocationAnalysisResult | null
): Promise<VoiceNavigateResponse> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/voice-navigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          lang,
          currentStationId,
          locationAnalysis,
        }),
      });
      if (resp.ok) {
        return (await resp.json()) as VoiceNavigateResponse;
      }
    } catch {
      // fall back locally
    }
  }

  if (payload.transcript?.trim()) {
    const local = resolveLocalVoiceQuery(
      bundle.stations,
      bundle.transfers,
      payload.transcript,
      lang,
      currentStationId,
      locationAnalysis
    );
    return {
      transcript: payload.transcript.trim(),
      ...local,
    };
  }

  const browserAi = await getBrowserAiClient();
  if (browserAi && payload.audioBase64) {
    try {
      const cleanAudio = payload.audioBase64.replace(/^data:[^;]+;base64,/, '');
      const tr = await browserAi.ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            { inlineData: { mimeType: payload.mimeType || 'audio/webm', data: cleanAudio } },
            {
              text: 'Transcribe the rider speaking in English, Marathi, or Hindi accurately. Return only the spoken text.',
            },
          ],
        },
      });
      const spokenText = (tr.text ?? '').trim();
      if (spokenText) {
        const local = resolveLocalVoiceQuery(
          bundle.stations,
          bundle.transfers,
          spokenText,
          lang,
          currentStationId,
          locationAnalysis
        );
        return { transcript: spokenText, ...local };
      }
    } catch {
      // fall through
    }
  }

  return {
    intent: 'clarify',
    fromStationId: null,
    toStationId: null,
    route: null,
    replyText: '',
    error:
      lang === 'mr'
        ? 'मायक्रोफोन ऑडिओसाठी Gemini API की आवश्यक आहे. कृपया खाली टाइप करा किंवा ब्राउझर स्पीच वापरा.'
        : lang === 'hi'
          ? 'ऑडियो प्रोसेसिंग के लिए Gemini API कुंजी आवश्यक है। कृपया नीचे टाइप करें।'
          : 'Audio transcription requires a Gemini API key (configured on server or in Settings). You can type your question directly.',
  };
}

export async function emergencyGuideWithFallback(
  bundle: AppDataBundle,
  text: string,
  stationId: string,
  platform: string,
  lang: Lang
): Promise<EmergencyGuidePayload> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/emergency-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, stationId, platform, lang }),
      });
      if (resp.ok) {
        return (await resp.json()) as EmergencyGuidePayload;
      }
    } catch {
      // fall back locally
    }
  }
  return resolveLocalEmergencyGuide(bundle.emergency, bundle.stations, text, stationId, platform, lang);
}

export async function locatePhotoWithFallback(
  bundle: AppDataBundle,
  imageBase64: string,
  mimeType: string,
  lang: Lang,
  mode: 'board' | 'surroundings'
): Promise<LocatePhotoResponse> {
  if (!IS_STATIC_MODE) {
    try {
      const resp = await fetch('/api/locate-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType, lang, mode }),
      });
      const data = (await resp.json()) as LocatePhotoResponse;
      if (resp.ok || data.matched_station_id !== undefined) {
        if (!resp.ok && data.error?.includes('API key')) {
          // Allow browser-key fallback if user saved one in Settings
        } else {
          return data;
        }
      }
    } catch {
      // try browser key below
    }
  }

  const browserAi = await getBrowserAiClient();
  if (!browserAi) {
    return {
      matched_station_id: null,
      confidence: 0,
      evidence: '',
      next_question: NOT_SURE_PHOTO_TEXT[lang],
      error:
        lang === 'mr'
          ? 'फोटो ओळखण्यासाठी Gemini API की आवश्यक आहे. तुम्ही खालील यादीतून स्टेशन निवडू शकता.'
          : lang === 'hi'
            ? 'फोटो पहचानने के लिए Gemini API कुंजी आवश्यक है। आप नीचे सूची से स्टेशन चुन सकते हैं।'
            : 'Photo AI needs a Gemini API key (.env.local on server, or Settings). You can pick your station directly below.',
    };
  }

  try {
    const { ai, Type } = browserAi;
    const candidates = bundle.stations.stations.map((s) => ({
      id: s.id,
      en: s.name.en,
      mr: s.name.mr,
      lines: s.lines,
      landmarks: s.landmarks ?? [],
      aliases: s.aliases ?? [],
    }));
    const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';
    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

    const prompt =
      mode === 'surroundings'
        ? `Match this Pune Metro surroundings photo ONLY to the candidate station list. If confidence < 0.70, set matched_station_id to null. Respond in ${langName}; use "${ASK_STAFF_TEXT[lang]}" for unverified exits/platforms.\nCandidates:\n${JSON.stringify(
            candidates
          )}`
        : `Read this Pune Metro station name board or sign and match ONLY to one station ID from the candidate list. If blurry or confidence < 0.70, set matched_station_id to null and next_question to "${NOT_SURE_PHOTO_TEXT[lang]}". Write evidence and next_question in ${langName}.\nCandidates:\n${JSON.stringify(
            candidates
          )}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { mimeType, data: cleanBase64 } },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matched_station_id: { type: Type.STRING, nullable: true },
            matched_exit_id: { type: Type.STRING, nullable: true },
            confidence: { type: Type.NUMBER },
            evidence: { type: Type.STRING },
            next_question: { type: Type.STRING },
            guidance_steps: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['confidence', 'evidence', 'next_question'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as LocatePhotoResponse;
    const matched = bundle.stations.stations.find((s) => s.id === parsed.matched_station_id);
    if (!matched || (parsed.confidence ?? 0) < 0.7) {
      return {
        matched_station_id: null,
        confidence: parsed.confidence ?? 0,
        evidence: parsed.evidence || '',
        next_question: NOT_SURE_PHOTO_TEXT[lang],
        guidance_steps: [],
      };
    }

    return {
      matched_station_id: matched.id,
      matched_station_name: matched.name[lang],
      matched_exit_id: parsed.matched_exit_id ?? null,
      confidence: parsed.confidence,
      evidence: parsed.evidence || '',
      next_question: parsed.next_question || '',
      guidance_steps: Array.isArray(parsed.guidance_steps) ? parsed.guidance_steps.slice(0, 3) : [],
    };
  } catch {
    return {
      matched_station_id: null,
      confidence: 0,
      evidence: '',
      next_question: NOT_SURE_PHOTO_TEXT[lang],
      error: NOT_SURE_PHOTO_TEXT[lang],
    };
  }
}
