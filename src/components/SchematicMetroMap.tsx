import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Navigation, Volume2, VolumeX } from 'lucide-react';
import type { Lang, LineId, Station, StationsFile } from '../types/metro';
import type { Translations } from '../i18n/translations';
import { formatVerifiedOrStaff } from '../utils/routeEngine';
import { speakText, stopSpeaking } from '../utils/voicePlayer';

interface SchematicMetroMapProps {
  stationsData: StationsFile;
  lang: Lang;
  t: Translations;
  highlightedPathIds?: string[];
  selectedStartId?: string | null;
  selectedDestId?: string | null;
  compact?: boolean;
  onSelectAsStart?: (stationId: string) => void;
  onSelectAsDest?: (stationId: string) => void;
}

interface NodeCoord {
  x: number;
  y: number;
  labelAnchor?: 'start' | 'end' | 'middle';
  dx?: number;
  dy?: number;
}

const LINE_COLORS: Record<LineId, string> = {
  Pink: '#D91E75',
  Purple: '#7B2D8E',
  Aqua: '#0086BF',
};

const LINE_ENDPOINTS: Record<LineId, Record<Lang, string>> = {
  Pink: {
    en: 'Maan ⇄ District Court',
    mr: 'माण ⇄ जिल्हा न्यायालय',
    hi: 'माण ⇄ जिला न्यायालय',
  },
  Purple: {
    en: 'PCMC ⇄ Swargate',
    mr: 'पिंपरी-चिंचवड ⇄ स्वारगेट',
    hi: 'पिंपरी-चिंचवड ⇄ स्वारगेट',
  },
  Aqua: {
    en: 'Vanaz ⇄ Ramwadi',
    mr: 'वनाज ⇄ रामवाडी',
    hi: 'वनाज ⇄ रामवाडी',
  },
};

export const SchematicMetroMap: React.FC<SchematicMetroMapProps> = ({
  stationsData,
  lang,
  t,
  highlightedPathIds = [],
  selectedStartId,
  selectedDestId,
  compact = false,
  onSelectAsStart,
  onSelectAsDest,
}) => {
  const [lineFilter, setLineFilter] = useState<'ALL' | LineId>('ALL');
  const [inspectedStationId, setInspectedStationId] = useState<string | null>(
    selectedStartId || 'civil-court'
  );
  const [showAllStations, setShowAllStations] = useState(false);
  const [speakingDiagram, setSpeakingDiagram] = useState(false);

  useEffect(() => {
    if (selectedStartId) {
      setInspectedStationId(selectedStartId);
    }
  }, [selectedStartId]);

  const highlightSet = useMemo(() => new Set(highlightedPathIds), [highlightedPathIds]);

  const coords = useMemo(() => {
    const map = new Map<string, NodeCoord>();

    // Pink Line (Line 3): 23 stations flowing from top-left to District Court
    const pinkOrdered = stationsData.stations
      .filter((s) => s.lines.includes('Pink'))
      .sort((a, b) => (a.order.Pink ?? 0) - (b.order.Pink ?? 0));

    pinkOrdered.forEach((s, idx) => {
      if (idx <= 8) {
        map.set(s.id, {
          x: 56 + idx * 36,
          y: idx === 0 ? 105 : 82,
          labelAnchor: 'middle',
          dx: 0,
          dy: idx % 2 === 0 ? -12 : 16,
        });
      } else {
        const step = idx - 8;
        map.set(s.id, {
          x: 332 + step * 14,
          y: 82 + step * 21,
          labelAnchor: 'end',
          dx: -12,
          dy: 6,
        });
      }
    });

    // Purple Line (Line 1): 14 stations top-center to bottom-center
    const purpleOrdered = stationsData.stations
      .filter((s) => s.lines.includes('Purple'))
      .sort((a, b) => (a.order.Purple ?? 0) - (b.order.Purple ?? 0));

    purpleOrdered.forEach((s, idx) => {
      if (s.id === 'civil-court') {
        map.set(s.id, {
          x: 615,
          y: 382,
          labelAnchor: 'start',
          dx: 14,
          dy: -6,
        });
      } else if (idx < 10) {
        map.set(s.id, {
          x: 615,
          y: 112 + idx * 26,
          labelAnchor: 'start',
          dx: 12,
          dy: 4,
        });
      } else {
        const afterIdx = idx - 10;
        map.set(s.id, {
          x: 615,
          y: 382 + afterIdx * 40,
          labelAnchor: 'start',
          dx: 12,
          dy: 4,
        });
      }
    });

    // Aqua Line (Line 2): Vanaz (bottom-left) -> Civil Court -> Ramwadi (upper-right)
    const aquaOrdered = stationsData.stations
      .filter((s) => s.lines.includes('Aqua'))
      .sort((a, b) => (a.order.Aqua ?? 0) - (b.order.Aqua ?? 0));

    aquaOrdered.forEach((s, idx) => {
      if (s.id === 'civil-court') return;
      if (idx < 8) {
        if (idx <= 3) {
          map.set(s.id, {
            x: 340 + idx * 45,
            y: 495,
            labelAnchor: 'middle',
            dx: 0,
            dy: 18,
          });
        } else {
          const diag = idx - 3;
          map.set(s.id, {
            x: 475 + diag * 28,
            y: 495 - diag * 24,
            labelAnchor: 'end',
            dx: -10,
            dy: 2,
          });
        }
      } else {
        const east = idx - 8;
        map.set(s.id, {
          x: 615 + east * 38,
          y: 382 - east * 28,
          labelAnchor: 'start',
          dx: 10,
          dy: 6,
        });
      }
    });

    return map;
  }, [stationsData]);

  const buildPolyline = (lineId: LineId): string => {
    const ordered = stationsData.stations
      .filter((s) => s.lines.includes(lineId))
      .sort((a, b) => (a.order[lineId] ?? 0) - (b.order[lineId] ?? 0));
    return ordered
      .map((s) => {
        const c = coords.get(s.id);
        return c ? `${c.x},${c.y}` : '';
      })
      .filter(Boolean)
      .join(' ');
  };

  const inspectedStation: Station | undefined = useMemo(
    () => stationsData.stations.find((s) => s.id === inspectedStationId),
    [stationsData.stations, inspectedStationId]
  );

  const visibleStations = useMemo(() => {
    if (lineFilter === 'ALL') return stationsData.stations;
    return stationsData.stations
      .filter((s) => s.lines.includes(lineFilter))
      .sort((a, b) => (a.order[lineFilter] ?? 0) - (b.order[lineFilter] ?? 0));
  }, [stationsData.stations, lineFilter]);

  const showLine = (id: LineId) => lineFilter === 'ALL' || lineFilter === id;

  const handleToggleDiagramSpeech = () => {
    if (speakingDiagram) {
      stopSpeaking();
      setSpeakingDiagram(false);
    } else {
      void speakText(`${t.visualInterchangeTitle}. ${t.twoNameBody}`, lang, {
        onStart: () => setSpeakingDiagram(true),
        onEnd: () => setSpeakingDiagram(false),
      });
    }
  };

  const interchangeBox = useMemo(() => {
    const p1 = coords.get('district-court-line3');
    const p2 = coords.get('civil-court');
    if (!p1 || !p2) return null;
    return {
      x: Math.min(p1.x, p2.x) - 24,
      y: Math.min(p1.y, p2.y) - 24,
      w: Math.abs(p2.x - p1.x) + 48,
      h: Math.abs(p2.y - p1.y) + 48,
      p1,
      p2,
    };
  }, [coords]);

  return (
    <div className="space-y-4">
      {/* Visual Line Filter Cards (Full Map only) */}
      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5" role="tablist" aria-label="Metro lines filter">
          <button
            type="button"
            role="tab"
            aria-selected={lineFilter === 'ALL'}
            onClick={() => setLineFilter('ALL')}
            className={`min-h-[54px] px-4 py-2.5 rounded-2xl border text-left transition-colors ${
              lineFilter === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
            }`}
          >
            <div className="text-sm font-extrabold">{t.filterAll}</div>
            <div className={`text-xs mt-0.5 ${lineFilter === 'ALL' ? 'text-slate-300' : 'text-slate-600'}`}>
              {stationsData.stations.length} {t.stopsLabel}
            </div>
          </button>

          {(['Pink', 'Purple', 'Aqua'] as LineId[]).map((lid) => {
            const active = lineFilter === lid;
            const filterLabel =
              lid === 'Pink' ? t.filterPink : lid === 'Purple' ? t.filterPurple : t.filterAqua;
            return (
              <button
                key={lid}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLineFilter(lid)}
                className={`min-h-[54px] px-4 py-2.5 rounded-2xl border text-left transition-colors flex items-center gap-3 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                }`}
              >
                <span
                  className="w-2.5 h-8 rounded-full shrink-0"
                  style={{ backgroundColor: LINE_COLORS[lid] }}
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate">{filterLabel}</div>
                  <div className={`text-xs truncate ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                    {LINE_ENDPOINTS[lid][lang]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive SVG Schematic Map */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs sm:text-sm font-semibold text-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: LINE_COLORS.Pink }} />
              {t.filterPink}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: LINE_COLORS.Purple }} />
              {t.filterPurple}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: LINE_COLORS.Aqua }} />
              {t.filterAqua}
            </span>
          </div>
          <span className="text-xs text-slate-500">
            {t.verifiedBadge}: {stationsData.metadata.verifiedDate}
          </span>
        </div>

        <svg
          viewBox="0 0 940 545"
          className={compact ? 'w-full h-auto select-none' : 'w-full min-w-[640px] h-auto select-none'}
          role="img"
          aria-label="Pune Metro Schematic Network Map"
        >
          {/* Visual Interchange Highlight Zone */}
          {interchangeBox && lineFilter === 'ALL' && (
            <g>
              <rect
                x={interchangeBox.x}
                y={interchangeBox.y}
                width={interchangeBox.w}
                height={interchangeBox.h}
                rx={16}
                fill="#f8fafc"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              {!compact && (
                <text
                  x={interchangeBox.x + interchangeBox.w / 2}
                  y={interchangeBox.y - 6}
                  fontSize="10"
                  fontWeight="700"
                  fill="#0f172a"
                  textAnchor="middle"
                >
                  {t.changeLinesHere}
                </text>
              )}
            </g>
          )}

          {/* Line polylines */}
          {showLine('Pink') && (
            <polyline
              points={buildPolyline('Pink')}
              fill="none"
              stroke={LINE_COLORS.Pink}
              strokeWidth={highlightSet.size > 0 ? 5 : 7}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={highlightSet.size > 0 ? 0.45 : 0.92}
            />
          )}
          {showLine('Purple') && (
            <polyline
              points={buildPolyline('Purple')}
              fill="none"
              stroke={LINE_COLORS.Purple}
              strokeWidth={highlightSet.size > 0 ? 5 : 7}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={highlightSet.size > 0 ? 0.45 : 0.92}
            />
          )}
          {showLine('Aqua') && (
            <polyline
              points={buildPolyline('Aqua')}
              fill="none"
              stroke={LINE_COLORS.Aqua}
              strokeWidth={highlightSet.size > 0 ? 5 : 7}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={highlightSet.size > 0 ? 0.45 : 0.92}
            />
          )}

          {/* Foot Overbridge link between District Court (Line 3) and Civil Court Interchange */}
          {interchangeBox && (
            <g>
              <line
                x1={interchangeBox.p1.x}
                y1={interchangeBox.p1.y}
                x2={interchangeBox.p2.x}
                y2={interchangeBox.p2.y}
                stroke={
                  highlightSet.has('district-court-line3') && highlightSet.has('civil-court')
                    ? '#0f172a'
                    : '#475569'
                }
                strokeWidth={
                  highlightSet.has('district-court-line3') && highlightSet.has('civil-court') ? 5 : 3
                }
                strokeDasharray="6 4"
              />
              <text
                x={(interchangeBox.p1.x + interchangeBox.p2.x) / 2}
                y={(interchangeBox.p1.y + interchangeBox.p2.y) / 2 - 14}
                fontSize="10"
                fontWeight="700"
                fill="#0f172a"
                textAnchor="middle"
              >
                FOB ~150m
              </text>
            </g>
          )}

          {/* Highlighted route overlay */}
          {highlightedPathIds.length >= 2 && (
            <polyline
              points={highlightedPathIds
                .map((id) => {
                  const c = coords.get(id);
                  return c ? `${c.x},${c.y}` : '';
                })
                .filter(Boolean)
                .join(' ')}
              fill="none"
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Station nodes */}
          {stationsData.stations.map((station) => {
            if (lineFilter !== 'ALL' && !station.lines.includes(lineFilter)) return null;
            const c = coords.get(station.id);
            if (!c) return null;

            const isStart = selectedStartId === station.id;
            const isDest = selectedDestId === station.id;
            const isOnPath = highlightSet.has(station.id);
            const isInspected = inspectedStationId === station.id;
            const primaryColor = LINE_COLORS[station.lines[0]];

            const keyLabelVisible =
              station.isTerminal ||
              station.isInterchange ||
              (!compact && station.isEventStop) ||
              isOnPath ||
              isInspected ||
              lineFilter !== 'ALL';

            const shortName =
              station.name[lang]
                .replace(' (Line 3 / Civil Court)', '')
                .replace(' (Civil Court Interchange)', '')
                .replace(' (Megapolis Circle)', '')
                .replace('Shree Shiv Chhatrapati Sports Complex, Mhalunge (Balewadi Stadium)', 'Balewadi Stadium')
                .replace('Shree Shiv Chhatrapati Shivaji Maharaj Chowk, Hinjawadi', 'Shivaji Chowk')
                .replace('Savitribai Phule Pune University', 'SPPU');

            return (
              <g
                key={station.id}
                role="button"
                tabIndex={0}
                aria-label={station.name[lang]}
                onClick={() => setInspectedStationId(station.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedStationId(station.id);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <circle cx={c.x} cy={c.y} r={14} fill="transparent" />

                {station.isInterchange && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={11}
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                  />
                )}

                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isStart || isDest ? 9 : station.isTerminal || station.isInterchange ? 7 : 5}
                  fill={isStart ? '#059669' : isDest ? '#dc2626' : isOnPath ? '#0f172a' : '#ffffff'}
                  stroke={isInspected ? '#0f172a' : primaryColor}
                  strokeWidth={isInspected || isOnPath ? 3.5 : 2.5}
                />

                {keyLabelVisible && (
                  <text
                    x={c.x + (c.dx ?? 0)}
                    y={c.y + (c.dy ?? 0)}
                    fontSize={isStart || isDest || station.isInterchange || station.isTerminal ? '11' : '9.5'}
                    fontWeight={isStart || isDest || station.isInterchange || station.isTerminal || isInspected ? '700' : '500'}
                    fill="#0f172a"
                    textAnchor={c.labelAnchor ?? 'start'}
                  >
                    {shortName.length > 24 ? `${shortName.slice(0, 22)}…` : shortName}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Visual Map Key / Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t border-slate-100 text-xs font-semibold text-slate-700">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" />
              {t.mapLegendStart}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
              {t.mapLegendDest}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-900 bg-white inline-block" />
              {t.mapLegendInterchange}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-5 border-t-2 border-dashed border-slate-600 inline-block" />
              {t.mapLegendBridge}
            </span>
          </div>
          {compact && onSelectAsStart && (
            <span className="text-slate-600">{t.tapMapToStartHint}</span>
          )}
        </div>

        {/* Compact inline station action bar when interactive in compact preview */}
        {compact && inspectedStation && (onSelectAsStart || onSelectAsDest) && (
          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 truncate">
                {inspectedStation.name[lang]}
              </div>
              <div className="text-xs text-slate-600">{inspectedStation.lines.join(' · ')}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {onSelectAsStart && (
                <button
                  type="button"
                  onClick={() => onSelectAsStart(inspectedStation.id)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-800"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t.setAsStart}
                </button>
              )}
              {onSelectAsDest && (
                <button
                  type="button"
                  onClick={() => onSelectAsDest(inspectedStation.id)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-900 bg-white text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-100"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {t.setAsDest}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selected Station Inspector Card (Full Map) */}
      {!compact && inspectedStation && (
        <div className="bg-white border-2 border-slate-900 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-600">
                {inspectedStation.lines.join(' · ')} · {t.verifiedBadge}: {inspectedStation.verified.date}
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {inspectedStation.name[lang]}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {onSelectAsStart && (
                <button
                  type="button"
                  onClick={() => onSelectAsStart(inspectedStation.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold inline-flex items-center gap-2 hover:bg-slate-800"
                >
                  <MapPin className="w-4 h-4" />
                  {t.setAsStart}
                </button>
              )}
              {onSelectAsDest && (
                <button
                  type="button"
                  onClick={() => onSelectAsDest(inspectedStation.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-900 text-slate-900 text-sm font-bold inline-flex items-center gap-2 hover:bg-slate-100"
                >
                  <Navigation className="w-4 h-4" />
                  {t.setAsDest}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm pt-2 border-t border-slate-100">
            <div>
              <div className="font-bold text-slate-700">{t.stationAddress}</div>
              <div className="text-slate-900 mt-0.5">
                {formatVerifiedOrStaff(inspectedStation.address, lang).text}
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-700">{t.helpPoints}</div>
              <div className="text-slate-900 mt-0.5">
                {formatVerifiedOrStaff(inspectedStation.helpPoints?.[0], lang).text}
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-700">{t.liftsInfo}</div>
              <div className="text-slate-900 mt-0.5">
                {formatVerifiedOrStaff(inspectedStation.lifts?.[0], lang).text}
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-700">{t.exitsInfo}</div>
              <div className="text-slate-900 mt-0.5">
                {inspectedStation.landmarks?.length
                  ? inspectedStation.landmarks.join(', ')
                  : formatVerifiedOrStaff(inspectedStation.exits?.[0]?.label, lang).text}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visual Cross-Section Diagram explaining District Court <-> Civil Court Interchange */}
      {!compact && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">{t.visualInterchangeTitle}</h2>
            <button
              type="button"
              onClick={handleToggleDiagramSpeech}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-900 text-slate-900 text-sm font-bold inline-flex items-center gap-2 hover:bg-slate-100"
            >
              {speakingDiagram ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{speakingDiagram ? t.stopReading : t.readAloud}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 820 260"
              className="w-full min-w-[540px] h-auto select-none"
              role="img"
              aria-label={t.visualInterchangeTitle}
            >
              {/* Elevated level line */}
              <text x="16" y="22" fontSize="11" fontWeight="700" fill="#475569">
                {t.elevatedLevelLabel}
              </text>

              {/* Pink Line Elevated Station Box */}
              <rect x="16" y="34" width="260" height="72" rx="14" fill="#fdf2f8" stroke="#D91E75" strokeWidth="2.5" />
              <circle cx="40" cy="60" r="8" fill="#D91E75" />
              <text x="58" y="64" fontSize="14" fontWeight="800" fill="#0f172a">
                {lang === 'mr' ? 'जिल्हा न्यायालय (पिंक)' : lang === 'hi' ? 'जिला न्यायालय (पिंक)' : 'District Court (Pink)'}
              </text>
              <text x="58" y="86" fontSize="12" fontWeight="600" fill="#475569">
                {LINE_ENDPOINTS.Pink[lang]}
              </text>

              {/* ~150m Foot Overbridge Arrow */}
              <line x1="286" y1="70" x2="524" y2="70" stroke="#0f172a" strokeWidth="3" strokeDasharray="7 5" />
              <polygon points="524,64 536,70 524,76" fill="#0f172a" />
              <polygon points="286,64 274,70 286,76" fill="#0f172a" />
              <rect x="330" y="48" width="150" height="44" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />
              <text x="405" y="67" fontSize="12" fontWeight="800" fill="#0f172a" textAnchor="middle">
                FOB ~150 m
              </text>
              <text x="405" y="83" fontSize="10.5" fontWeight="600" fill="#475569" textAnchor="middle">
                {t.mapLegendBridge}
              </text>

              {/* Aqua Line Elevated Station Box */}
              <rect x="544" y="34" width="260" height="72" rx="14" fill="#f0f9ff" stroke="#0086BF" strokeWidth="2.5" />
              <circle cx="568" cy="60" r="8" fill="#0086BF" />
              <text x="586" y="64" fontSize="14" fontWeight="800" fill="#0f172a">
                {lang === 'mr' ? 'सिव्हिल कोर्ट (अ‍ॅक्वा)' : lang === 'hi' ? 'सिविल कोर्ट (एक्वा)' : 'Civil Court (Aqua)'}
              </text>
              <text x="586" y="86" fontSize="12" fontWeight="600" fill="#475569">
                {LINE_ENDPOINTS.Aqua[lang]}
              </text>

              {/* Vertical Escalator/Lift connector */}
              <line x1="674" y1="106" x2="674" y2="180" stroke="#475569" strokeWidth="3" />
              <line x1="146" y1="106" x2="146" y2="145" stroke="#94a3b8" strokeWidth="2" />

              {/* Concourse Strip */}
              <rect x="16" y="128" width="788" height="36" rx="10" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
              <text x="410" y="150" fontSize="12.5" fontWeight="700" fill="#0f172a" textAnchor="middle">
                {t.concourseLevelLabel}
              </text>

              {/* Underground Purple Line Box */}
              <rect x="460" y="180" width="344" height="68" rx="14" fill="#faf5ff" stroke="#7B2D8E" strokeWidth="2.5" />
              <circle cx="486" cy="206" r="8" fill="#7B2D8E" />
              <text x="504" y="210" fontSize="14" fontWeight="800" fill="#0f172a">
                {lang === 'mr' ? 'सिव्हिल कोर्ट (पर्पल)' : lang === 'hi' ? 'सिविल कोर्ट (पर्पल)' : 'Civil Court (Purple)'}
              </text>
              <text x="504" y="231" fontSize="12" fontWeight="600" fill="#475569">
                {t.undergroundLevelLabel} · {LINE_ENDPOINTS.Purple[lang]}
              </text>
            </svg>
          </div>
        </div>
      )}

      {/* Collapsible Full Station Directory (auto-shown when filtering a single line) */}
      {!compact && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-base font-bold text-slate-900">
              {lineFilter === 'ALL'
                ? t.filterAll
                : (t[`filter${lineFilter}` as keyof Translations] as string)}{' '}
              ({visibleStations.length})
            </div>
            {lineFilter === 'ALL' && (
              <button
                type="button"
                onClick={() => setShowAllStations((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 text-sm font-bold inline-flex items-center gap-2 hover:bg-slate-100"
              >
                {showAllStations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <span>{showAllStations ? t.hideStationsBtn : t.browseStationsBtn}</span>
              </button>
            )}
          </div>

          {(lineFilter !== 'ALL' || showAllStations) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              {visibleStations.map((s) => (
                <button
                  key={`${s.id}-${lineFilter}`}
                  type="button"
                  onClick={() => setInspectedStationId(s.id)}
                  className={`min-h-[48px] text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                    inspectedStationId === s.id
                      ? 'border-slate-900 bg-slate-100'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {s.name[lang]}
                    </div>
                    <div className="text-xs text-slate-500">
                      {s.lines.join(' / ')}
                      {s.isInterchange ? ' · Interchange' : ''}
                    </div>
                  </div>
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: LINE_COLORS[s.lines[0]] }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
