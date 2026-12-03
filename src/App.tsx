import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  HelpCircle,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Settings,
  Train,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n/translations';
import type {
  ComputedRoute,
  DestinationOption,
  Lang,
  LineId,
  LocationAnalysisResult,
  Station,
} from './types/metro';
import {
  analyzeLocationWithFallback,
  computeRouteWithFallback,
  describeRouteWithFallback,
  detectCurrentCoordinates,
  fetchServerCapabilities,
  getBrowserGeminiKey,
  loadAppDataBundle,
  type AppDataBundle,
} from './utils/appClient';
import {
  PUNE_AREA_PRESETS,
  analyzeLocationAndOptions,
  buildLocationVoiceSummary,
  calculateLeaveTime,
  computeRoute,
  searchStations,
} from './utils/routeEngine';
import { speakText, stopSpeaking, type VoiceSpeed } from './utils/voicePlayer';
import { SchematicMetroMap } from './components/SchematicMetroMap';
import { PhotoHelperModal } from './components/PhotoHelperModal';
import { VoiceAssistantDrawer } from './components/VoiceAssistantDrawer';
import { DirectGeminiBar } from './components/DirectGeminiBar';
import { QuickUserGuide } from './components/QuickUserGuide';
import { HelpAndDirectoryView } from './components/HelpAndDirectoryView';
import { EmergencyView } from './components/EmergencyView';
import { SettingsModal } from './components/SettingsModal';

type MainSection = 'plan' | 'map' | 'guide' | 'help' | 'emergency';
type PlanStepScreen = 'language' | 'where-am-i' | 'where-going' | 'route-summary' | 'step-cards' | 'arrived';

const LINE_HEX: Record<LineId, string> = {
  Pink: '#D91E75',
  Purple: '#7B2D8E',
  Aqua: '#0086BF',
};

const STORAGE_ROUTE_KEY = 'pms_last_route_v1';

export default function App() {
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return { autostart: false, lang: null as Lang | null };
    const sp = new URLSearchParams(window.location.search);
    const l = sp.get('lang');
    return {
      autostart: sp.get('autostart') === '1',
      lang: l === 'en' || l === 'mr' || l === 'hi' ? (l as Lang) : null,
    };
  }, []);

  const [lang, setLang] = useState<Lang>(initialParams.lang ?? 'en');
  const [section, setSection] = useState<MainSection>('plan');
  const [planScreen, setPlanScreen] = useState<PlanStepScreen>(
    initialParams.autostart || initialParams.lang ? 'where-am-i' : 'language'
  );

  const [dataBundle, setDataBundle] = useState<AppDataBundle | null>(null);
  const [dataMode, setDataMode] = useState<'server' | 'static' | 'cached'>('server');
  const [serverAiConfigured, setServerAiConfigured] = useState(false);
  const [browserKeyPresent, setBrowserKeyPresent] = useState(() => Boolean(getBrowserGeminiKey()));
  const [dataError, setDataError] = useState<string | null>(null);
  const [offlineNotice, setOfflineNotice] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Journey state
  const [fromStationId, setFromStationId] = useState<string | null>(null);
  const [toStationId, setToStationId] = useState<string | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [arriveBy, setArriveBy] = useState('');
  const [onTrainOpen, setOnTrainOpen] = useState(false);
  const [onTrainLine, setOnTrainLine] = useState<LineId>('Pink');

  const [activeRoute, setActiveRoute] = useState<ComputedRoute | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [geminiSummary, setGeminiSummary] = useState<string | null>(null);
  const [explainingRoute, setExplainingRoute] = useState(false);

  // Modals & Voice Assistant state
  const [photoModal, setPhotoModal] = useState<{
    open: boolean;
    mode: 'board' | 'surroundings';
    target: 'from' | 'to';
  }>({ open: false, mode: 'board', target: 'from' });
  const [voiceDrawerOpen, setVoiceDrawerOpen] = useState(false);
  const [seniorAutoSpeak, setSeniorAutoSpeak] = useState(false);
  const [voiceSpeed, setVoiceSpeed] = useState<VoiceSpeed>('slow');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [surroundingsGuidance, setSurroundingsGuidance] = useState<string[] | null>(null);

  // GPS Location ask & automatic analytics state
  const [locationAskDismissed, setLocationAskDismissed] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locationAnalysis, setLocationAnalysis] = useState<LocationAnalysisResult | null>(null);

  const t = TRANSLATIONS[lang];

  // Load verified data files (live from /api/data locally, bundled JSON on static GitHub Pages / offline)
  useEffect(() => {
    let cancelled = false;
    void loadAppDataBundle()
      .then(({ bundle, mode }) => {
        if (cancelled) return;
        setDataBundle(bundle);
        setDataMode(mode);
        if (mode === 'cached') {
          setOfflineNotice(true);
          try {
            const cachedRoute = localStorage.getItem(STORAGE_ROUTE_KEY);
            if (cachedRoute) {
              setActiveRoute(JSON.parse(cachedRoute) as ComputedRoute);
            }
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (!cancelled) setDataError('Could not load station data.');
      });

    void fetchServerCapabilities().then((caps) => {
      if (!cancelled) {
        setServerAiConfigured(caps.aiConfigured);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Recompute active route automatically if language changes while viewing a route
  useEffect(() => {
    if (!dataBundle || !fromStationId || !toStationId) return;
    if (planScreen === 'route-summary' || planScreen === 'step-cards' || planScreen === 'arrived') {
      const updated = computeRoute(
        dataBundle.stations,
        dataBundle.transfers,
        fromStationId,
        toStationId,
        lang
      );
      if (updated) {
        setActiveRoute(updated);
      }
    }
  }, [lang, dataBundle, fromStationId, toStationId, planScreen]);

  // Keep progress bar and screen headers cleanly at the top when navigating
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [section, planScreen, currentStepIdx]);

  // Senior Auto-Speak when stepping through cards
  useEffect(() => {
    if (!seniorAutoSpeak || section !== 'plan') return;
    if (planScreen === 'step-cards' && activeRoute) {
      const step = activeRoute.steps[currentStepIdx];
      if (step) {
        const speech = `${step.title}. ${step.instruction}. ${step.platformText || ''}`;
        void speakText(speech, lang, {
          speed: voiceSpeed,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } else if (planScreen === 'arrived' && activeRoute) {
      void speakText(`${t.arrivedTitle}. ${activeRoute.toStation.name[lang]}. ${t.arrivedSubtitle}`, lang, {
        speed: voiceSpeed,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
  }, [seniorAutoSpeak, voiceSpeed, planScreen, currentStepIdx, section, activeRoute, lang, t.arrivedTitle, t.arrivedSubtitle]);

  const stationsList = useMemo(() => dataBundle?.stations.stations ?? [], [dataBundle]);

  const keyEventStops = useMemo(
    () => stationsList.filter((s) => s.isEventStop),
    [stationsList]
  );

  const filteredFromStations = useMemo(
    () => searchStations(stationsList, fromQuery),
    [stationsList, fromQuery]
  );

  const filteredToStations = useMemo(
    () => searchStations(stationsList, toQuery).filter((s) => s.id !== fromStationId),
    [stationsList, toQuery, fromStationId]
  );

  const fromStation = useMemo(
    () => stationsList.find((s) => s.id === fromStationId) ?? null,
    [stationsList, fromStationId]
  );

  const toStation = useMemo(
    () => stationsList.find((s) => s.id === toStationId) ?? null,
    [stationsList, toStationId]
  );

  const onTrainStations = useMemo(() => {
    return stationsList
      .filter((s) => s.lines.includes(onTrainLine))
      .sort((a, b) => (a.order[onTrainLine] ?? 0) - (b.order[onTrainLine] ?? 0));
  }, [stationsList, onTrainLine]);

  const handleComputeAndOpenRoute = async (
    startId: string,
    destId: string,
    targetArriveBy = arriveBy
  ) => {
    if (!dataBundle) return;
    stopSpeaking();
    setGeminiSummary(null);

    const { route, fromServer } = await computeRouteWithFallback(
      dataBundle,
      startId,
      destId,
      lang,
      targetArriveBy || undefined
    );

    if (route) {
      setActiveRoute(route);
      setFromStationId(startId);
      setToStationId(destId);
      setCurrentStepIdx(0);
      setSection('plan');
      setPlanScreen('route-summary');
      if (!fromServer && dataMode === 'server') {
        setOfflineNotice(true);
      }
      try {
        localStorage.setItem(STORAGE_ROUTE_KEY, JSON.stringify(route));
      } catch {
        // ignore
      }
    }
  };

  const handleSelectStartStation = (startId: string) => {
    setFromStationId(startId);
    if (toStationId && toStationId !== startId) {
      void handleComputeAndOpenRoute(startId, toStationId);
    } else {
      setSection('plan');
      setPlanScreen('where-going');
    }
  };

  const handleExplainWithGemini = async () => {
    if (!activeRoute) return;
    setExplainingRoute(true);
    try {
      const summary = await describeRouteWithFallback(activeRoute, lang);
      if (summary) {
        setGeminiSummary(summary);
        if (seniorAutoSpeak) {
          void speakText(summary, lang, {
            speed: voiceSpeed,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          });
        }
      }
    } finally {
      setExplainingRoute(false);
    }
  };

  const handleSpeakToggle = (text: string) => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      void speakText(text, lang, {
        speed: voiceSpeed,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
  };

  const getStationLabel = (s: Station) => s.name[lang];

  const formatDistance = (km: number): string => {
    if (km < 1) {
      const meters = Math.max(10, Math.round(km * 1000));
      return lang === 'mr' ? `${meters} मी` : lang === 'hi' ? `${meters} मी` : `${meters} m`;
    }
    const rounded = km.toFixed(1);
    return lang === 'mr' ? `${rounded} किमी` : lang === 'hi' ? `${rounded} किमी` : `${rounded} km`;
  };

  const buildDestinationOptionsForStation = (station: Station): DestinationOption[] => {
    if (!dataBundle) return [];
    const coords = station.coords ?? { lat: 18.5306, lng: 73.8527 };
    const candidate = analyzeLocationAndOptions(
      dataBundle.stations,
      dataBundle.transfers,
      coords.lat,
      coords.lng,
      lang
    );
    if (candidate.primaryStation?.id === station.id) {
      return candidate.destinationOptions;
    }
    const hubIds = [
      'district-court-line3',
      'civil-court',
      'swargate',
      'pune-railway-station',
      'sppu',
      'aundh',
      'wakad-chowk',
      'maan',
      'vanaz',
      'ramwadi',
      'pcmc',
    ].filter((id) => id !== station.id && id !== station.interchangePartnerId);

    const options: DestinationOption[] = [];
    for (const destId of hubIds) {
      const r = computeRoute(dataBundle.stations, dataBundle.transfers, station.id, destId, lang);
      if (r) {
        options.push({
          station: r.toStation,
          totalMinutes: r.totalMinutes,
          totalStops: r.totalStops,
          changesCount: r.changesCount,
          linesUsed: r.linesUsed,
        });
      }
      if (options.length >= 6) break;
    }
    return options;
  };

  const handleSelectNearbyStart = (station: Station) => {
    setFromStationId(station.id);
    if (locationAnalysis) {
      setLocationAnalysis({
        ...locationAnalysis,
        primaryStation: station,
        destinationOptions: buildDestinationOptionsForStation(station),
      });
    }
  };

  const applyCoordinatesAnalysis = async (
    lat: number,
    lng: number,
    source: 'gps' | 'network' | 'area',
    speakSummary = true
  ) => {
    if (!dataBundle) return;
    setLocatingGps(true);
    setGpsError(null);
    setLocationAskDismissed(true);

    try {
      const analysis = await analyzeLocationWithFallback(dataBundle, lat, lng, lang, source);
      setLocationAnalysis(analysis);
      if (analysis.primaryStation) {
        setFromStationId(analysis.primaryStation.id);
        if (speakSummary) {
          const summarySpeech = buildLocationVoiceSummary(analysis, lang);
          if (summarySpeech) {
            void speakText(summarySpeech, lang, {
              speed: voiceSpeed,
              onStart: () => setIsSpeaking(true),
              onEnd: () => setIsSpeaking(false),
            });
          }
        }
      }
    } finally {
      setLocatingGps(false);
    }
  };

  const handleLocateUser = async () => {
    if (!dataBundle) return;
    setLocatingGps(true);
    setGpsError(null);
    setLocationAskDismissed(true);
    setSection('plan');
    setPlanScreen('where-am-i');

    const detected = await detectCurrentCoordinates();
    if (detected.ok) {
      await applyCoordinatesAnalysis(detected.lat, detected.lng, detected.source, true);
      return;
    }

    setLocatingGps(false);
    if (detected.reason === 'denied') {
      setGpsError(t.locationDeniedMsg);
    } else if (detected.reason === 'insecure') {
      setGpsError(
        lang === 'mr'
          ? 'HTTPS शिवाय ब्राउझर GPS उपलब्ध नाही. खाली तुमचा पुण्यातील परिसर निवडा.'
          : lang === 'hi'
            ? 'HTTPS के बिना ब्राउज़र GPS उपलब्ध नहीं है। नीचे अपना पुणे क्षेत्र चुनें।'
            : 'Browser GPS requires HTTPS or localhost. Pick your Pune area below to find your closest station.'
      );
    } else {
      setGpsError(
        lang === 'mr'
          ? 'GPS सिग्नल मिळाला नाही. खाली तुमचा पुण्यातील परिसर निवडा किंवा पुन्हा प्रयत्न करा.'
          : lang === 'hi'
            ? 'GPS सिग्नल नहीं मिला। नीचे अपना पुणे क्षेत्र चुनें या फिर से प्रयास करें।'
            : 'Could not get GPS fix right now. Pick your Pune area below to calculate the closest metro station.'
      );
    }
  };

  if (dataError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-slate-900">
        <div className="max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-bold">{t.appName}</h1>
          <p className="text-base text-slate-700">{dataError}</p>
        </div>
      </div>
    );
  }

  if (!dataBundle) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-slate-900">
        <Loader2 className="w-8 h-8 animate-spin text-slate-900 mb-3" />
        <p className="text-base font-semibold text-slate-700">{t.appName}</p>
      </div>
    );
  }

  // Screen 1: Language Selection Screen
  if (section === 'plan' && planScreen === 'language') {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-slate-50 text-slate-900 px-4 py-8">
        <main className="max-w-xl w-full mx-auto my-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-600">
              <span className="inline-block w-3 h-3 rounded-full bg-[#D91E75]" />
              <span className="inline-block w-3 h-3 rounded-full bg-[#7B2D8E]" />
              <span className="inline-block w-3 h-3 rounded-full bg-[#0086BF]" />
              <span>Pune Metro Saathi</span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {t.chooseLanguageTitle}
            </h1>
            <p className="text-base text-slate-600">{t.chooseLanguageSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {(
              [
                { code: 'en' as Lang, label: 'English', sub: 'Step-by-step Pune Metro guide' },
                { code: 'mr' as Lang, label: 'मराठी', sub: 'पुणे मेट्रो प्रवासी मार्गदर्शक' },
                { code: 'hi' as Lang, label: 'हिन्दी', sub: 'पुणे मेट्रो यात्री मार्गदर्शिका' },
              ]
            ).map((opt) => {
              const selected = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setLang(opt.code);
                    setPlanScreen('where-am-i');
                  }}
                  className={`min-h-[68px] px-5 py-4 rounded-2xl border-2 text-left flex items-center justify-between gap-4 transition-colors ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <div>
                    <div className="text-xl font-extrabold">{opt.label}</div>
                    <div className={`text-sm ${selected ? 'text-slate-300' : 'text-slate-600'}`}>
                      {opt.sub}
                    </div>
                  </div>
                  <Navigation className="w-5 h-5 shrink-0" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setPlanScreen('where-am-i')}
            className="min-h-[54px] w-full rounded-2xl bg-slate-900 text-white text-lg font-bold hover:bg-slate-800"
          >
            {t.continueBtn}
          </button>
        </main>

        <footer className="max-w-3xl mx-auto text-center text-sm text-slate-600 pt-6">
          {t.footerDisclaimer}
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 md:pb-0">
      {/* Compact Sticky Top Bar (< 60px height) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setSection('plan');
            setPlanScreen('where-am-i');
          }}
          className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          {t.appName}
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-semibold text-slate-600">
          {(
            [
              { id: 'plan', label: t.navPlan },
              { id: 'map', label: t.navMap },
              { id: 'guide', label: t.navGuide },
              { id: 'help', label: t.navHelp },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`min-h-[40px] px-2 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                section === item.id
                  ? 'text-slate-900 border-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Language + Voice Saathi + Emergency */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5" role="group" aria-label="Language">
            {(['en', 'mr', 'hi'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`min-h-[36px] px-2 sm:px-2.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                  lang === code ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'mr' ? 'मरा' : 'हिं'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setVoiceDrawerOpen(true)}
            aria-label={t.voiceHelpBtn}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-slate-800"
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t.voiceHelpBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('emergency')}
            aria-label={t.emergencyBtn}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-lg bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 hover:bg-red-800"
          >
            <AlertTriangle className="w-4 h-4" />
            <span className="hidden sm:inline">{t.emergencyBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="App settings"
            className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 bg-white text-slate-700 inline-flex items-center justify-center hover:bg-slate-100 shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
        {offlineNotice && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm font-semibold text-slate-900">
            {t.offlineSavedNotice}
          </div>
        )}

        {/* Direct Gemini Help & Improved Sound Bar directly on the app */}
        {section !== 'emergency' && (
          <DirectGeminiBar
            bundle={dataBundle}
            lang={lang}
            t={t}
            aiConfigured={serverAiConfigured || browserKeyPresent}
            serverAvailable={dataMode === 'server'}
            currentStationId={fromStationId}
            locationAnalysis={locationAnalysis}
            seniorAutoSpeak={seniorAutoSpeak}
            voiceSpeed={voiceSpeed}
            onToggleSeniorAutoSpeak={() => setSeniorAutoSpeak((v) => !v)}
            onChangeVoiceSpeed={setVoiceSpeed}
            onOpenVoiceDrawer={() => setVoiceDrawerOpen(true)}
            onApplyRoute={(route) => {
              setFromStationId(route.fromStation.id);
              setToStationId(route.toStation.id);
              setActiveRoute(route);
              setCurrentStepIdx(0);
              setSection('plan');
              setPlanScreen('route-summary');
            }}
            onRequestLocate={() => void handleLocateUser()}
            onOpenMap={() => setSection('map')}
            onOpenTicketHelp={() => setSection('help')}
            onOpenEmergency={() => setSection('emergency')}
          />
        )}

        {/* CORE PLAN FLOW */}
        {section === 'plan' && planScreen === 'where-am-i' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left primary column: clean Where are you? */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {t.whereAreYouTitle}
                </h1>
                <p className="text-base text-slate-600 mt-1">{t.whereAreYouSubtitle}</p>
              </div>

              {toStation && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-800 uppercase">{t.goingToLabel}</div>
                    <div className="text-base font-extrabold text-slate-900">{getStationLabel(toStation)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setToStationId(null)}
                    className="min-h-[36px] px-3 rounded-lg border border-emerald-300 bg-white text-xs font-bold text-slate-800 hover:bg-emerald-100"
                  >
                    {t.closeBtn}
                  </button>
                </div>
              )}

              {/* Ask User for Location (explicit tap before browser geolocation prompt) */}
              {!locationAnalysis && !locationAskDismissed && !locatingGps && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-300 space-y-3">
                  <div className="flex items-start gap-3">
                    <LocateFixed className="w-5 h-5 text-slate-900 shrink-0 mt-1" />
                    <div className="space-y-0.5">
                      <h2 className="text-base font-extrabold text-slate-900">{t.locationAskTitle}</h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {t.locationAskBody}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleLocateUser()}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 hover:bg-slate-800"
                    >
                      <LocateFixed className="w-4 h-4 shrink-0" />
                      <span>{t.allowLocationBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocationAskDismissed(true)}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-bold text-sm sm:text-base hover:bg-slate-100"
                    >
                      {t.dismissLocationBtn}
                    </button>
                  </div>
                  <div className="pt-2 border-t border-slate-200 space-y-1.5">
                    <div className="text-xs font-bold text-slate-600">{t.pickAreaLabel}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {PUNE_AREA_PRESETS.slice(0, 6).map((area) => (
                        <button
                          key={area.id}
                          type="button"
                          onClick={() => void applyCoordinatesAnalysis(area.lat, area.lng, 'area', true)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:border-slate-900"
                        >
                          {area.label[lang]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {locatingGps && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-base font-semibold text-slate-800">
                  <Loader2 className="w-5 h-5 animate-spin text-slate-900 shrink-0" />
                  <span>{t.detectingLocation}</span>
                </div>
              )}

              {gpsError && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-sm sm:text-base font-semibold text-slate-900 space-y-3">
                  <div>{gpsError}</div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-700">{t.pickAreaLabel}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {PUNE_AREA_PRESETS.map((area) => (
                        <button
                          key={area.id}
                          type="button"
                          onClick={() => void applyCoordinatesAnalysis(area.lat, area.lng, 'area', true)}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 hover:border-slate-900"
                        >
                          {area.label[lang]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Automatic Location Analytics & 1-Tap Destination Options */}
              {locationAnalysis && locationAnalysis.primaryStation && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border-2 border-slate-900 space-y-4">
                  {locationAnalysis.outsidePuneArea && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-sm font-semibold text-slate-900">
                      {t.outsidePuneNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-600">
                        {t.nearestStationDetected}
                      </div>
                      <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                        {getStationLabel(locationAnalysis.primaryStation)}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-slate-700 font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full inline-block"
                            style={{ backgroundColor: LINE_HEX[locationAnalysis.primaryStation.lines[0]] }}
                          />
                          {locationAnalysis.primaryStation.lines.join(' / ')}
                        </span>
                        {(() => {
                          const match = locationAnalysis.nearestStations.find(
                            (n) => n.station.id === locationAnalysis.primaryStation?.id
                          );
                          if (!match) return null;
                          return (
                            <>
                              <span>
                                · {formatDistance(match.roadDistanceKm)} {t.awayLabel} ({match.compassDir})
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-900 text-xs font-bold">
                                ~{match.walkMinutes <= 18 ? `${match.walkMinutes} ${t.walkMinLabel}` : `${match.autoMinutes} ${t.autoMinLabel}`}
                              </span>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const summarySpeech = buildLocationVoiceSummary(locationAnalysis, lang);
                          if (summarySpeech) handleSpeakToggle(summarySpeech);
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-slate-800"
                      >
                        {isSpeaking ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
                        <span>{isSpeaking ? t.stopReading : t.hearSuggestionsBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleLocateUser()}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold inline-flex items-center gap-1.5 hover:bg-slate-100"
                      >
                        <LocateFixed className="w-4 h-4 shrink-0" />
                        <span>{t.useMyLocationBtn}</span>
                      </button>
                    </div>
                  </div>

                  {toStation && toStation.id !== locationAnalysis.primaryStation.id && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleComputeAndOpenRoute(locationAnalysis.primaryStation!.id, toStation.id)
                      }
                      className="min-h-[48px] w-full px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-bold text-sm sm:text-base hover:bg-emerald-800"
                    >
                      {t.showMyWayBtn}: {getStationLabel(locationAnalysis.primaryStation)} → {getStationLabel(toStation)}
                    </button>
                  )}

                  {locationAnalysis.nearestStations.length > 1 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-600">
                        {t.nearbyStationsLabel}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {locationAnalysis.nearestStations.map((m) => {
                          const isSelected = m.station.id === locationAnalysis.primaryStation?.id;
                          return (
                            <button
                              key={m.station.id}
                              type="button"
                              onClick={() => handleSelectNearbyStart(m.station)}
                              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors ${
                                isSelected
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-900 border-slate-300 hover:border-slate-900'
                              }`}
                            >
                              {getStationLabel(m.station)} ({formatDistance(m.roadDistanceKm)} · ~{m.walkMinutes <= 18 ? `${m.walkMinutes}m` : `${m.autoMinutes}m auto`})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {locationAnalysis.destinationOptions.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 space-y-3">
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {t.suggestedDestinationsTitle}
                        </h2>
                        <p className="text-sm text-slate-600">
                          {t.suggestedDestinationsSubtitle}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {locationAnalysis.destinationOptions.slice(0, 4).map((opt) => (
                          <button
                            key={opt.station.id}
                            type="button"
                            onClick={() => {
                              const startId = fromStationId ?? locationAnalysis.primaryStation!.id;
                              void handleComputeAndOpenRoute(startId, opt.station.id);
                            }}
                            className="min-h-[60px] px-3.5 py-2.5 rounded-2xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 group text-left flex items-center justify-between gap-2.5 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-base font-extrabold truncate">
                                {getStationLabel(opt.station)}
                              </div>
                              <div className="text-xs text-slate-600 group-hover:text-slate-300 mt-0.5">
                                ~{opt.totalMinutes} min · {opt.totalStops} {t.stopsLabel} ·{' '}
                                {opt.changesCount === 0
                                  ? t.noChangeLabel
                                  : opt.changesCount === 1 && lang === 'en'
                                    ? '1 Change'
                                    : `${opt.changesCount} ${t.changesLabel}`}
                              </div>
                            </div>
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0"
                              style={{ backgroundColor: LINE_HEX[opt.station.lines[0]] }}
                            />
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!fromStationId && locationAnalysis.primaryStation) {
                            setFromStationId(locationAnalysis.primaryStation.id);
                          }
                          setPlanScreen('where-going');
                        }}
                        className="min-h-[48px] w-full px-4 py-2.5 rounded-xl border border-slate-900 bg-white text-slate-900 font-bold text-base hover:bg-slate-100"
                      >
                        {t.otherDestinationBtn}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Search Starting Station */}
              <div className="space-y-3">
                <input
                  type="text"
                  value={fromQuery}
                  onChange={(e) => setFromQuery(e.target.value)}
                  placeholder={t.searchStationPlaceholder}
                  aria-label={t.searchStationPlaceholder}
                  className="w-full min-h-[52px] px-4 rounded-2xl border-2 border-slate-300 focus:border-slate-900 focus:outline-none text-base text-slate-900"
                />

                {!fromQuery && !locationAnalysis && (
                  <div className="text-sm font-bold text-slate-600">
                    {t.popularStopsLabel}
                  </div>
                )}

                {(fromQuery || !locationAnalysis) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {(fromQuery ? filteredFromStations : keyEventStops.slice(0, 6)).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectStartStation(s.id)}
                        className="min-h-[54px] px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-900 text-left flex items-center justify-between gap-2.5 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
                            {getStationLabel(s)}
                          </div>
                          <div className="text-xs text-slate-600">
                            {s.lines.join(' / ')}
                            {s.isInterchange ? ' · Interchange' : ''}
                          </div>
                        </div>
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: LINE_HEX[s.lines[0]] }}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Other clear ways to start */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="text-sm font-bold text-slate-700">{t.otherWaysTitle}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {locationAskDismissed && !locationAnalysis && (
                    <button
                      type="button"
                      onClick={handleLocateUser}
                      disabled={locatingGps}
                      className="sm:col-span-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-900 bg-slate-50 text-slate-900 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <LocateFixed className="w-4 h-4 shrink-0" />
                      <span>{t.useMyLocationBtn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPhotoModal({ open: true, mode: 'board', target: 'from' })}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span>{t.photoBoardBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoiceDrawerOpen(true)}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{t.voiceHelpBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOnTrainOpen((v) => !v)}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <Train className="w-4 h-4 shrink-0" />
                    <span>{t.onTrainBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPhotoModal({ open: true, mode: 'surroundings', target: 'from' })}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>{t.imLostBtn}</span>
                  </button>
                </div>

                {/* I'm on the train inline picker */}
                {onTrainOpen && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="text-sm font-bold text-slate-900">{t.onTrainSubtitle}</div>
                    <div className="flex flex-wrap gap-2">
                      {(['Pink', 'Purple', 'Aqua'] as LineId[]).map((lid) => (
                        <button
                          key={lid}
                          type="button"
                          onClick={() => setOnTrainLine(lid)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border ${
                            onTrainLine === lid
                              ? 'text-white border-transparent'
                              : 'bg-white text-slate-800 border-slate-300'
                          }`}
                          style={onTrainLine === lid ? { backgroundColor: LINE_HEX[lid] } : undefined}
                        >
                          {lid}
                        </button>
                      ))}
                    </div>
                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onTrainStations.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setOnTrainOpen(false);
                            handleSelectStartStation(s.id);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-left text-sm font-semibold text-slate-900 hover:border-slate-900"
                        >
                          {getStationLabel(s)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Interactive Visual Metro Map & Clear Services */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">{t.allLinesTitle}</h2>
                  <button
                    type="button"
                    onClick={() => setSection('map')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-slate-800"
                  >
                    <MapIcon className="w-4 h-4" />
                    <span>{t.openFullMapBtn}</span>
                  </button>
                </div>

                <SchematicMetroMap
                  stationsData={dataBundle.stations}
                  lang={lang}
                  t={t}
                  compact
                  highlightedPathIds={activeRoute?.stationPathIds ?? []}
                  selectedStartId={fromStationId}
                  selectedDestId={toStationId}
                  onSelectAsStart={(id) => {
                    handleSelectStartStation(id);
                  }}
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">{t.servicesTitle}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSection('map')}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <MapIcon className="w-4 h-4 shrink-0" />
                    <span>{t.navMap}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('help')}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    <span>{t.ticketHelpTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('guide')}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-100"
                  >
                    <BookOpen className="w-4 h-4 shrink-0" />
                    <span>{t.navGuide}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 3: WHERE ARE YOU GOING? */}
        {section === 'plan' && planScreen === 'where-going' && (
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 space-y-5">
            {surroundingsGuidance && surroundingsGuidance.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">{t.imLostBtn}</div>
                <ol className="list-decimal pl-5 space-y-1 text-base text-slate-800">
                  {surroundingsGuidance.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-100 border border-slate-200">
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase">{t.startingFromLabel}</div>
                <div className="text-lg font-extrabold text-slate-900">
                  {fromStation ? getStationLabel(fromStation) : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlanScreen('where-am-i')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 hover:bg-slate-50"
              >
                {t.changeStartBtn}
              </button>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {t.whereGoingTitle}
              </h1>
              <p className="text-base text-slate-600 mt-1">{t.whereGoingSubtitle}</p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPhotoModal({ open: true, mode: 'board', target: 'to' })}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-900 text-slate-900 font-bold text-sm inline-flex items-center gap-2 hover:bg-slate-50"
              >
                <Camera className="w-4 h-4" />
                {t.photoBoardBtn}
              </button>
              <button
                type="button"
                onClick={() => setSection('map')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold text-sm inline-flex items-center gap-2 hover:bg-slate-50"
              >
                <MapIcon className="w-4 h-4" />
                {t.pickOnMapBtn}
              </button>
            </div>

            <div>
              <input
                type="text"
                value={toQuery}
                onChange={(e) => setToQuery(e.target.value)}
                placeholder={t.searchStationPlaceholder}
                aria-label={t.goingToLabel}
                className="w-full min-h-[54px] px-4 rounded-2xl border-2 border-slate-300 focus:border-slate-900 focus:outline-none text-base text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {(toQuery ? filteredToStations : keyEventStops.filter((s) => s.id !== fromStationId)).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (fromStationId) void handleComputeAndOpenRoute(fromStationId, s.id);
                  }}
                  className="min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:text-white group text-left flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-base font-bold truncate">{getStationLabel(s)}</div>
                    <div className="text-xs text-slate-600 group-hover:text-slate-300">
                      {s.lines.join(' / ')}
                    </div>
                  </div>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: LINE_HEX[s.lines[0]] }}
                  />
                </button>
              ))}
            </div>

            {fromStation && toStation && (
              <button
                type="button"
                onClick={() => void handleComputeAndOpenRoute(fromStation.id, toStation.id)}
                className="min-h-[56px] w-full rounded-2xl bg-slate-900 text-white text-lg font-bold hover:bg-slate-800"
              >
                {t.showMyWayBtn}
              </button>
            )}
          </div>
        )}

        {/* SCREEN 4: ROUTE MAP VIEW (Metro Map First — No Time/Metric Clutter) */}
        {section === 'plan' && planScreen === 'route-summary' && activeRoute && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPlanScreen('where-going')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-sm inline-flex items-center gap-2 hover:bg-slate-100"
              >
                <ArrowLeft className="w-4 h-4" />
                {t.goingToLabel}
              </button>

              <div className="text-xs font-semibold text-slate-500">
                {t.verifiedBadge}: {activeRoute.verifiedDate}
              </div>
            </div>

            {/* Route Header + Voice & Step-by-Step Actions */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeRoute.linesUsed.map((lid) => (
                      <span
                        key={lid}
                        className="px-3 py-1 rounded-lg text-xs font-bold text-white"
                        style={{ backgroundColor: LINE_HEX[lid] }}
                      >
                        {lid} Line
                      </span>
                    ))}
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800">
                      {activeRoute.totalStops} {t.stopsLabel}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800">
                      ~{activeRoute.totalMinutes} min
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-800">
                      {activeRoute.changesCount === 0
                        ? t.noChangeLabel
                        : `${activeRoute.changesCount} ${t.changesLabel}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                      {activeRoute.fromStation.name[lang]} → {activeRoute.toStation.name[lang]}
                    </h1>
                    {activeRoute.fromStation.id !== activeRoute.toStation.id && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleComputeAndOpenRoute(
                            activeRoute.toStation.id,
                            activeRoute.fromStation.id
                          )
                        }
                        title="Swap start and destination"
                        aria-label="Swap start and destination"
                        className="min-h-[38px] px-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-100"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const fullText = activeRoute.steps
                        .map((s, idx) => `${idx + 1}. ${s.title}. ${s.instruction}`)
                        .join(' ');
                      handleSpeakToggle(fullText);
                    }}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-900 text-slate-900 font-bold inline-flex items-center gap-2 hover:bg-slate-100"
                  >
                    {isSpeaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                    <span>{isSpeaking ? t.stopReading : t.readAloud}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExplainWithGemini}
                    disabled={explainingRoute}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-bold inline-flex items-center gap-2 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {explainingRoute && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{explainingRoute ? t.explainingRoute : t.askGeminiExplain}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStepIdx(0);
                      setPlanScreen('step-cards');
                    }}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-900 text-white font-extrabold inline-flex items-center gap-2 hover:bg-slate-800"
                  >
                    <span>{t.startStepsBtn}</span>
                  </button>
                </div>
              </div>

              {/* Arrive-By Backward Time Planner */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2.5 text-sm font-bold text-slate-700">
                  <Clock className="w-4 h-4 text-slate-700 shrink-0" />
                  <span>{t.arriveByLabel}:</span>
                  <input
                    type="time"
                    value={arriveBy}
                    onChange={(e) => setArriveBy(e.target.value)}
                    aria-label={t.arriveByLabel}
                    className="min-h-[38px] px-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-900"
                  />
                </label>

                {arriveBy && (() => {
                  const leaveTime = calculateLeaveTime(arriveBy, activeRoute.totalMinutes, 10);
                  if (!leaveTime) return null;
                  return (
                    <div className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold flex flex-wrap items-center gap-2">
                      <span>{t.leaveAtLabel}:</span>
                      <span className="text-base font-extrabold tabular-nums">{leaveTime}</span>
                      <span className="text-xs text-slate-300 font-normal">({t.bufferNote})</span>
                    </div>
                  );
                })()}
              </div>

              {geminiSummary && (
                <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 whitespace-pre-line text-base text-slate-900 leading-relaxed">
                  {geminiSummary}
                </div>
              )}
            </div>

            {/* Full-Width Interactive Route Metro Map */}
            <SchematicMetroMap
              stationsData={dataBundle.stations}
              lang={lang}
              t={t}
              compact
              highlightedPathIds={activeRoute.stationPathIds}
              selectedStartId={activeRoute.fromStation.id}
              selectedDestId={activeRoute.toStation.id}
            />

            {/* Essential Line, Change Point, Platform & Exit Strip */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeRoute.steps.map((step, i) => (
                  <div
                    key={step.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-6 h-6 rounded-full text-xs font-extrabold text-white inline-flex items-center justify-center shrink-0"
                          style={{ backgroundColor: step.lineColor || '#0f172a' }}
                        >
                          {i + 1}
                        </span>
                        <span className="text-base font-bold text-slate-900">{step.title}</span>
                      </div>
                      {step.platformText && (
                        <span className="text-xs font-bold text-slate-700">{step.platformText}</span>
                      )}
                    </div>
                    <p className="text-sm sm:text-base text-slate-800">{step.instruction}</p>
                    {step.exitText && (
                      <div className="text-sm font-bold text-slate-900">{step.exitText}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 5: STEP CARDS WITH PROGRESS BAR & DONE BUTTON */}
        {section === 'plan' && planScreen === 'step-cards' && activeRoute && (
          <div className="max-w-2xl mx-auto space-y-5">
            {(() => {
              const total = activeRoute.steps.length;
              const step = activeRoute.steps[currentStepIdx];
              const pct = Math.round(((currentStepIdx + 1) / total) * 100);

              return (
                <>
                  {/* Progress Bar */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-sm font-bold text-slate-800">
                      <span>
                        {t.stepOf
                          .replace('{current}', String(currentStepIdx + 1))
                          .replace('{total}', String(total))}
                      </span>
                      <span className="tabular-nums">{pct}%</span>
                    </div>
                    <div
                      className="w-full h-3.5 bg-slate-200 rounded-full overflow-hidden"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full bg-slate-900 transition-transform duration-200 origin-left"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Single Focused Step Card */}
                  <div className="bg-white border-2 border-slate-900 rounded-3xl p-6 sm:p-8 space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      {step.lineId ? (
                        <span
                          className="px-3.5 py-1.5 rounded-xl text-sm font-extrabold text-white"
                          style={{ backgroundColor: step.lineColor || '#0f172a' }}
                        >
                          {step.lineId} Line
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-slate-600">{step.stationName}</span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleSpeakToggle(`${step.title}. ${step.instruction}. ${step.platformText || ''}`)
                        }
                        className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-900 text-slate-900 font-bold inline-flex items-center gap-2 hover:bg-slate-100"
                      >
                        {isSpeaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        <span>{isSpeaking ? t.stopReading : t.readAloud}</span>
                      </button>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                      {step.title}
                    </h1>

                    <p className="text-xl text-slate-800 leading-relaxed font-medium">
                      {step.instruction}
                    </p>

                    {step.platformText && (
                      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900">
                        {step.platformText}
                      </div>
                    )}

                    {step.exitText && (
                      <div className="p-4 rounded-2xl bg-slate-100 border border-slate-200 text-base font-bold text-slate-900">
                        {step.exitText}
                      </div>
                    )}

                    {step.detail && (
                      <p className="text-sm text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                        {step.detail}
                      </p>
                    )}

                    {/* Big Done Button */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                      {currentStepIdx > 0 && (
                        <button
                          type="button"
                          onClick={() => setCurrentStepIdx((idx) => Math.max(0, idx - 1))}
                          className="min-h-[56px] px-6 py-3 rounded-2xl border border-slate-300 text-slate-900 font-bold text-base hover:bg-slate-100"
                        >
                          {t.prevStepBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          if (currentStepIdx + 1 < total) {
                            setCurrentStepIdx((idx) => idx + 1);
                          } else {
                            setPlanScreen('arrived');
                          }
                        }}
                        className="min-h-[60px] flex-1 px-6 py-3 rounded-2xl bg-slate-900 text-white font-extrabold text-lg hover:bg-slate-800"
                      >
                        {t.doneBtn}
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ARRIVED / FINAL PATH SCREEN */}
        {section === 'plan' && planScreen === 'arrived' && activeRoute && (
          <div className="max-w-xl mx-auto bg-white border-2 border-slate-900 rounded-3xl p-6 sm:p-8 text-center space-y-5">
            <CheckCircle2 className="w-14 h-14 text-emerald-700 mx-auto" />
            <h1 className="text-3xl font-extrabold text-slate-900">{t.arrivedTitle}</h1>
            <div className="text-xl font-bold text-slate-800">
              {activeRoute.toStation.name[lang]}
            </div>
            <p className="text-base text-slate-600">{t.arrivedSubtitle}</p>
            {activeRoute.toStation.landmarks && activeRoute.toStation.landmarks.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-base text-slate-800">
                {activeRoute.toStation.landmarks.join(' · ')}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setFromStationId(null);
                setToStationId(null);
                setFromQuery('');
                setToQuery('');
                setArriveBy('');
                setSurroundingsGuidance(null);
                setActiveRoute(null);
                setPlanScreen('where-am-i');
              }}
              className="min-h-[56px] w-full rounded-2xl bg-slate-900 text-white text-lg font-extrabold hover:bg-slate-800"
            >
              {t.finishTripBtn}
            </button>
          </div>
        )}

        {/* ALL-LINES FULL PLAN SCREEN */}
        {section === 'map' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {t.allLinesTitle}
              </h1>
              <p className="text-base text-slate-600 mt-1">{t.allLinesSubtitle}</p>
            </div>
            <SchematicMetroMap
              stationsData={dataBundle.stations}
              lang={lang}
              t={t}
              highlightedPathIds={activeRoute?.stationPathIds ?? []}
              selectedStartId={fromStationId}
              selectedDestId={toStationId}
              onSelectAsStart={(id) => {
                handleSelectStartStation(id);
              }}
              onSelectAsDest={(id) => {
                if (fromStationId && fromStationId !== id) {
                  void handleComputeAndOpenRoute(fromStationId, id);
                } else {
                  setToStationId(id);
                  setSection('plan');
                  setPlanScreen('where-am-i');
                }
              }}
            />
          </div>
        )}

        {/* QUICK USER GUIDE SCREEN */}
        {section === 'guide' && (
          <QuickUserGuide
            lang={lang}
            t={t}
            onStartPlanning={() => {
              setSection('plan');
              setPlanScreen('where-am-i');
            }}
            onOpenMap={() => setSection('map')}
            onOpenVoice={() => setVoiceDrawerOpen(true)}
          />
        )}

        {/* TICKET HELP & STATION DIRECTORY */}
        {section === 'help' && (
          <HelpAndDirectoryView
            contactsData={dataBundle.contacts}
            stationsData={dataBundle.stations}
            lang={lang}
            t={t}
            defaultStationId={fromStationId}
            onSelectAsStart={(id) => {
              handleSelectStartStation(id);
            }}
          />
        )}

        {/* EMERGENCY SCREEN */}
        {section === 'emergency' && (
          <EmergencyView
            bundle={dataBundle}
            emergencyData={dataBundle.emergency}
            stationsData={dataBundle.stations}
            lang={lang}
            t={t}
            currentStationId={fromStationId}
          />
        )}
      </main>

      {/* Mandatory Footer on Every Screen */}
      <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 border-t border-slate-200 text-center text-sm text-slate-600">
        {t.footerDisclaimer}
      </footer>

      {/* Mobile Bottom Navigation Bar (56px height, total sticky <= 112px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {(
          [
            { id: 'plan', label: t.navPlan, Icon: MapPin },
            { id: 'map', label: t.navMap, Icon: MapIcon },
            { id: 'guide', label: t.navGuide, Icon: BookOpen },
            { id: 'help', label: t.navHelp, Icon: HelpCircle },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                active ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[82px]">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Photo Helper Modal */}
      <PhotoHelperModal
        open={photoModal.open}
        bundle={dataBundle}
        mode={photoModal.mode}
        lang={lang}
        t={t}
        onClose={() => setPhotoModal((prev) => ({ ...prev, open: false }))}
        onConfirmStation={(stationId, guidanceSteps) => {
          setPhotoModal((prev) => ({ ...prev, open: false }));
          if (guidanceSteps && guidanceSteps.length > 0) {
            setSurroundingsGuidance(guidanceSteps);
          } else {
            setSurroundingsGuidance(null);
          }
          if (photoModal.target === 'from') {
            handleSelectStartStation(stationId);
          } else if (fromStationId && fromStationId !== stationId) {
            void handleComputeAndOpenRoute(fromStationId, stationId);
          } else {
            setToStationId(stationId);
          }
        }}
      />

      {/* Voice Saathi Assistant Drawer */}
      <VoiceAssistantDrawer
        open={voiceDrawerOpen}
        bundle={dataBundle}
        lang={lang}
        t={t}
        aiConfigured={serverAiConfigured || browserKeyPresent}
        serverAvailable={dataMode === 'server'}
        currentStationId={fromStationId}
        locationAnalysis={locationAnalysis}
        seniorAutoSpeak={seniorAutoSpeak}
        voiceSpeed={voiceSpeed}
        onToggleSeniorAutoSpeak={() => setSeniorAutoSpeak((v) => !v)}
        onChangeVoiceSpeed={setVoiceSpeed}
        onClose={() => setVoiceDrawerOpen(false)}
        onApplyRoute={(route) => {
          setFromStationId(route.fromStation.id);
          setToStationId(route.toStation.id);
          setActiveRoute(route);
          setCurrentStepIdx(0);
          setSection('plan');
          setPlanScreen('route-summary');
        }}
        onRequestLocate={() => void handleLocateUser()}
        onOpenMap={() => {
          setVoiceDrawerOpen(false);
          setSection('map');
        }}
        onOpenTicketHelp={() => {
          setVoiceDrawerOpen(false);
          setSection('help');
        }}
        onOpenEmergency={() => {
          setVoiceDrawerOpen(false);
          setSection('emergency');
        }}
      />

      {/* App Mode & Optional Browser Gemini Key Settings */}
      <SettingsModal
        open={settingsOpen}
        lang={lang}
        mode={dataMode}
        serverAiConfigured={serverAiConfigured}
        onClose={() => setSettingsOpen(false)}
        onKeyChanged={() => setBrowserKeyPresent(Boolean(getBrowserGeminiKey()))}
      />
    </div>
  );
}
