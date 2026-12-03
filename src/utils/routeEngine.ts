import type {
  CompassDir,
  ComputedRoute,
  EmergencyFile,
  Lang,
  LineId,
  LineInfo,
  LocationAnalysisResult,
  NearestStationMatch,
  RouteStep,
  Station,
  StationsFile,
  TransferInfo,
  TransfersFile,
} from '../types/metro';

export const ASK_STAFF_TEXT: Record<Lang, string> = {
  en: 'Ask station staff.',
  mr: 'स्टेशन कर्मचाऱ्यांना विचारा.',
  hi: 'स्टेशन स्टाफ से पूछें।',
};

export const NOT_SURE_PHOTO_TEXT: Record<Lang, string> = {
  en: 'Not sure. Try another photo.',
  mr: 'खात्री नाही. दुसरा फोटो काढून पहा.',
  hi: 'पक्का नहीं है। दूसरी फोटो लेकर देखें।',
};

export function isUnverifiedValue(val?: string | null): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return /\[verify[^\]]*\]/i.test(trimmed);
}

export function formatVerifiedOrStaff(
  val: string | undefined | null,
  lang: Lang
): { text: string; isStaffFallback: boolean } {
  if (isUnverifiedValue(val)) {
    return { text: ASK_STAFF_TEXT[lang], isStaffFallback: true };
  }
  return { text: val!.trim(), isStaffFallback: false };
}

export function searchStations(stations: Station[], query: string): Station[] {
  const q = query.trim().toLowerCase();
  if (!q) return stations;
  return stations.filter((s) => {
    const haystack = [
      s.name.en,
      s.name.mr,
      s.name.hi,
      s.id,
      ...(s.aliases ?? []),
      ...(s.landmarks ?? []),
      ...(s.exits?.flatMap((e) => e.landmarks) ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function calculateLeaveTime(
  arriveByHHMM: string,
  travelMinutes: number,
  bufferMinutes = 10
): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(arriveByHHMM.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;

  let totalMins = hours * 60 + mins - Math.ceil(travelMinutes) - bufferMinutes;
  while (totalMins < 0) {
    totalMins += 24 * 60;
  }
  const outH = Math.floor(totalMins / 60) % 24;
  const outM = totalMins % 60;
  return `${String(outH).padStart(2, '0')}:${String(outM).padStart(2, '0')}`;
}

interface GraphNode {
  key: string; // `${stationId}::${lineId}`
  stationId: string;
  lineId: LineId;
}

interface GraphEdge {
  toKey: string;
  weight: number;
  kind: 'ride' | 'transfer';
  transfer?: TransferInfo;
}

function getStationsOnLine(stations: Station[], lineId: LineId): Station[] {
  return stations
    .filter((s) => s.lines.includes(lineId) && typeof s.order[lineId] === 'number')
    .sort((a, b) => (a.order[lineId] ?? 0) - (b.order[lineId] ?? 0));
}

function findTerminalTowards(
  stations: Station[],
  lineId: LineId,
  fromStation: Station,
  nextStation: Station
): Station {
  const ordered = getStationsOnLine(stations, lineId);
  const fromOrder = fromStation.order[lineId] ?? 0;
  const nextOrder = nextStation.order[lineId] ?? 0;
  if (nextOrder > fromOrder) {
    return ordered[ordered.length - 1];
  }
  return ordered[0];
}

function getLineName(lines: LineInfo[], lineId: LineId, lang: Lang): string {
  const found = lines.find((l) => l.id === lineId);
  return found ? found.name[lang] : lineId;
}

function getLineColor(lines: LineInfo[], lineId: LineId): string {
  return lines.find((l) => l.id === lineId)?.color ?? '#0f172a';
}

export function computeRoute(
  stationsData: StationsFile,
  transfersData: TransfersFile,
  fromStationId: string,
  toStationId: string,
  lang: Lang,
  arriveByHHMM?: string
): ComputedRoute | null {
  const stationMap = new Map<string, Station>();
  for (const s of stationsData.stations) {
    stationMap.set(s.id, s);
  }

  const fromStation = stationMap.get(fromStationId);
  const toStation = stationMap.get(toStationId);
  if (!fromStation || !toStation) return null;

  // Same station or interchange partner check
  if (fromStation.id === toStation.id) {
    return {
      fromStation,
      toStation,
      linesUsed: fromStation.lines,
      stationPathIds: [fromStation.id],
      totalStops: 0,
      totalMinutes: 0,
      changesCount: 0,
      changeStationNames: [],
      verifiedDate: stationsData.metadata.verifiedDate,
      steps: [
        {
          id: 'same-station',
          type: 'exit',
          stationId: fromStation.id,
          stationName: fromStation.name[lang],
          title:
            lang === 'mr'
              ? 'तुम्ही आधीच येथे आहात'
              : lang === 'hi'
                ? 'आप पहले से यहीं हैं'
                : 'You are already at this station',
          instruction:
            lang === 'mr'
              ? `${fromStation.name.mr} येथे योग्य बाहेर पडण्याचा मार्ग निवडा. स्पष्ट नसल्यास ${ASK_STAFF_TEXT.mr}`
              : lang === 'hi'
                ? `${fromStation.name.hi} पर सही निकास चुनें। स्पष्ट न होने पर ${ASK_STAFF_TEXT.hi}`
                : `Use the station exit for your destination at ${fromStation.name.en}. If unsure, ${ASK_STAFF_TEXT.en}`,
          platformText: ASK_STAFF_TEXT[lang],
          exitText: ASK_STAFF_TEXT[lang],
          needsStaffConfirmation: true,
        },
      ],
    };
  }

  const nodes = new Map<string, GraphNode>();
  const adj = new Map<string, GraphEdge[]>();

  const ensureNode = (stationId: string, lineId: LineId): string => {
    const key = `${stationId}::${lineId}`;
    if (!nodes.has(key)) {
      nodes.set(key, { key, stationId, lineId });
      adj.set(key, []);
    }
    return key;
  };

  // Build ride edges along each line
  for (const line of stationsData.lines) {
    const ordered = getStationsOnLine(stationsData.stations, line.id);
    for (let i = 0; i < ordered.length; i++) {
      const currKey = ensureNode(ordered[i].id, line.id);
      if (i + 1 < ordered.length) {
        const nextKey = ensureNode(ordered[i + 1].id, line.id);
        adj.get(currKey)!.push({
          toKey: nextKey,
          weight: line.avgMinutesPerStop,
          kind: 'ride',
        });
        adj.get(nextKey)!.push({
          toKey: currKey,
          weight: line.avgMinutesPerStop,
          kind: 'ride',
        });
      }
    }
  }

  // Build transfer edges from transfers.json
  for (const tr of transfersData.transfers) {
    const sFrom = stationMap.get(tr.from);
    const sTo = stationMap.get(tr.to);
    if (!sFrom || !sTo) continue;

    if (tr.from === tr.to && tr.betweenLines && tr.betweenLines.length >= 2) {
      // Internal interchange between lines at same station
      for (const l1 of tr.betweenLines) {
        for (const l2 of tr.betweenLines) {
          if (l1 === l2) continue;
          if (!sFrom.lines.includes(l1) || !sFrom.lines.includes(l2)) continue;
          const k1 = ensureNode(sFrom.id, l1);
          const k2 = ensureNode(sFrom.id, l2);
          adj.get(k1)!.push({
            toKey: k2,
            weight: tr.walkMinutes + 2, // transfer penalty
            kind: 'transfer',
            transfer: tr,
          });
        }
      }
    } else {
      // Paired station interchange (e.g., District Court Line 3 <-> Civil Court Interchange)
      for (const l1 of sFrom.lines) {
        for (const l2 of sTo.lines) {
          const k1 = ensureNode(sFrom.id, l1);
          const k2 = ensureNode(sTo.id, l2);
          adj.get(k1)!.push({
            toKey: k2,
            weight: tr.walkMinutes + 2,
            kind: 'transfer',
            transfer: tr,
          });
          if (tr.bidirectional) {
            adj.get(k2)!.push({
              toKey: k1,
              weight: tr.walkMinutes + 2,
              kind: 'transfer',
              transfer: tr,
            });
          }
        }
      }
    }
  }

  // Dijkstra from all starting line nodes of fromStation
  const dist = new Map<string, number>();
  const prev = new Map<string, { prevKey: string; edge: GraphEdge } | null>();
  const visited = new Set<string>();

  for (const l of fromStation.lines) {
    const startKey = ensureNode(fromStation.id, l);
    dist.set(startKey, 0);
    prev.set(startKey, null);
  }

  while (true) {
    let bestKey: string | null = null;
    let bestDist = Infinity;
    for (const [k, d] of dist.entries()) {
      if (!visited.has(k) && d < bestDist) {
        bestDist = d;
        bestKey = k;
      }
    }
    if (!bestKey) break;
    visited.add(bestKey);

    for (const edge of adj.get(bestKey) ?? []) {
      const alt = bestDist + edge.weight;
      if (alt < (dist.get(edge.toKey) ?? Infinity)) {
        dist.set(edge.toKey, alt);
        prev.set(edge.toKey, { prevKey: bestKey, edge });
      }
    }
  }

  // Pick best destination line node
  let bestEndKey: string | null = null;
  let bestEndDist = Infinity;
  for (const l of toStation.lines) {
    const endKey = `${toStation.id}::${l}`;
    const d = dist.get(endKey);
    if (typeof d === 'number' && d < bestEndDist) {
      bestEndDist = d;
      bestEndKey = endKey;
    }
  }

  if (!bestEndKey) return null;

  // Reconstruct path
  const chain: Array<{ node: GraphNode; viaEdge?: GraphEdge }> = [];
  let cursor: string | null = bestEndKey;
  while (cursor) {
    const node = nodes.get(cursor)!;
    const p = prev.get(cursor);
    chain.unshift({ node, viaEdge: p?.edge });
    cursor = p ? p.prevKey : null;
  }

  // Group into ride segments and transfer edges
  const steps: RouteStep[] = [];
  const linesUsed: LineId[] = [];
  const stationPathIds: string[] = [];
  const changeStationNames: string[] = [];
  let totalStops = 0;
  let totalMinutes = 0;

  // Entry step
  const firstStation = stationMap.get(chain[0].node.stationId)!;
  const entryAccessInfo = firstStation.accessSides?.length
    ? firstStation.accessSides.join(' / ')
    : undefined;
  steps.push({
    id: 'step-enter',
    type: 'enter',
    stationId: firstStation.id,
    stationName: firstStation.name[lang],
    title:
      lang === 'mr'
        ? `${firstStation.name.mr} येथे प्रवेश करा`
        : lang === 'hi'
          ? `${firstStation.name.hi} स्टेशन में प्रवेश करें`
          : `Enter ${firstStation.name.en}`,
    instruction:
      lang === 'mr'
        ? `स्टेशनमध्ये प्रवेश करा, तिकीट स्कॅन करा आणि कॉन्कोर्सवर जा. प्रवेश स्पष्ट नसल्यास ${ASK_STAFF_TEXT.mr}`
        : lang === 'hi'
          ? `स्टेशन में प्रवेश करें, टिकट स्कैन करें और कॉनकोर्स पर जाएं। प्रवेश द्वार न मिलने पर ${ASK_STAFF_TEXT.hi}`
          : `Enter the station and scan your QR ticket or Metro card at the gates. Unsure about the gate? ${ASK_STAFF_TEXT.en}`,
    detail: entryAccessInfo,
    platformText: ASK_STAFF_TEXT[lang],
    needsStaffConfirmation: true,
  });

  // Walk through chain to build ride segments and transfers
  let idx = 0;
  while (idx < chain.length) {
    const segStart = chain[idx];
    const lineId = segStart.node.lineId;
    if (!linesUsed.includes(lineId)) linesUsed.push(lineId);

    // Collect consecutive ride nodes on the same line
    const rideStations: Station[] = [stationMap.get(segStart.node.stationId)!];
    let j = idx + 1;
    while (j < chain.length && chain[j].viaEdge?.kind === 'ride' && chain[j].node.lineId === lineId) {
      rideStations.push(stationMap.get(chain[j].node.stationId)!);
      totalMinutes += chain[j].viaEdge!.weight;
      j++;
    }

    for (const rs of rideStations) {
      if (stationPathIds[stationPathIds.length - 1] !== rs.id) {
        stationPathIds.push(rs.id);
      }
    }

    if (rideStations.length > 1) {
      const boardStation = rideStations[0];
      const alightStation = rideStations[rideStations.length - 1];
      const stopsCount = rideStations.length - 1;
      totalStops += stopsCount;
      const lineInfo = stationsData.lines.find((l) => l.id === lineId);
      const rideMinutes = Math.round(stopsCount * (lineInfo?.avgMinutesPerStop ?? 2.2));
      const towardsStation = findTerminalTowards(
        stationsData.stations,
        lineId,
        boardStation,
        rideStations[1]
      );

      // Look up verified platform for this line & direction
      const matchedPlatform = boardStation.platforms?.find(
        (p) =>
          p.line === lineId &&
          p.towards.toLowerCase().includes(towardsStation.name.en.split(' ')[0].toLowerCase())
      );
      const platformResult = formatVerifiedOrStaff(matchedPlatform?.platform, lang);
      const lineName = getLineName(stationsData.lines, lineId, lang);
      const lineColor = getLineColor(stationsData.lines, lineId);
      const levelNote = boardStation.level ? ` (${boardStation.level})` : '';

      steps.push({
        id: `step-ride-${steps.length}`,
        type: 'board',
        lineId,
        lineColor,
        stationId: boardStation.id,
        stationName: boardStation.name[lang],
        towards: towardsStation.name[lang],
        platformText: platformResult.isStaffFallback
          ? `${lang === 'mr' ? 'फलाट' : lang === 'hi' ? 'प्लेटफॉर्म' : 'Platform'}: ${platformResult.text}`
          : `${lang === 'mr' ? 'फलाट' : lang === 'hi' ? 'प्लेटफॉर्म' : 'Platform'} ${platformResult.text}`,
        stopsCount,
        estimatedMinutes: rideMinutes,
        needsStaffConfirmation: platformResult.isStaffFallback,
        staffReason: platformResult.isStaffFallback ? ASK_STAFF_TEXT[lang] : undefined,
        title:
          lang === 'mr'
            ? `${lineName} पकडा`
            : lang === 'hi'
              ? `${lineName} पकड़ें`
              : `Board ${lineName}`,
        instruction:
          lang === 'mr'
            ? `${boardStation.name.mr}${levelNote} येथून ${towardsStation.name.mr} दिशेकडे जाणारी ${lineName} पकडा. ${stopsCount} स्टेशन नंतर ${alightStation.name.mr} येथे उतरा.`
            : lang === 'hi'
              ? `${boardStation.name.hi}${levelNote} से ${towardsStation.name.hi} की ओर जाने वाली ${lineName} लें। ${stopsCount} स्टॉप के बाद ${alightStation.name.hi} पर उतरें।`
              : `At ${boardStation.name.en}${levelNote}, board the ${lineName} towards ${towardsStation.name.en}. Ride ${stopsCount} stop${stopsCount === 1 ? '' : 's'} and get off at ${alightStation.name.en}.`,
        detail: rideStations.map((s) => s.name[lang]).join(' → '),
      });
    }

    // Check if next edge is a transfer
    if (j < chain.length && chain[j].viaEdge?.kind === 'transfer') {
      const tr = chain[j].viaEdge!.transfer;
      const trFrom = stationMap.get(chain[j - 1].node.stationId)!;
      const trTo = stationMap.get(chain[j].node.stationId)!;
      const nextLineName = getLineName(stationsData.lines, chain[j].node.lineId, lang);
      const nextLineColor = getLineColor(stationsData.lines, chain[j].node.lineId);

      totalMinutes += tr?.walkMinutes ?? 4;
      changeStationNames.push(trFrom.id === trTo.id ? trFrom.name[lang] : `${trFrom.name[lang]} → ${trTo.name[lang]}`);

      const walkTexts = (tr?.walkSteps ?? []).map((ws) => {
        if (!ws.verified) {
          return `${ws.text[lang]}`;
        }
        return ws.text[lang];
      });
      const hasUnverifiedWalk = (tr?.walkSteps ?? []).some((ws) => !ws.verified);

      steps.push({
        id: `step-transfer-${steps.length}`,
        type: 'transfer',
        lineId: chain[j].node.lineId,
        lineColor: nextLineColor,
        stationId: trTo.id,
        stationName: trTo.name[lang],
        platformText: ASK_STAFF_TEXT[lang],
        estimatedMinutes: tr?.walkMinutes ?? 4,
        needsStaffConfirmation: hasUnverifiedWalk || !tr?.verified,
        title:
          lang === 'mr'
            ? `${trFrom.name.mr} येथे लाईन बदला`
            : lang === 'hi'
              ? `${trFrom.name.hi} पर लाइन बदलें`
              : `Change lines at ${trFrom.id === trTo.id ? trFrom.name.en : 'District Court / Civil Court'}`,
        instruction:
          walkTexts.join(' ') ||
          (lang === 'mr'
            ? `${nextLineName} कडे जाण्यासाठी चिन्हांचे अनुसरण करा. ${ASK_STAFF_TEXT.mr}`
            : lang === 'hi'
              ? `${nextLineName} के लिए संकेतों का पालन करें। ${ASK_STAFF_TEXT.hi}`
              : `Follow interchange signs to ${nextLineName}. ${ASK_STAFF_TEXT.en}`),
        detail: tr?.ticketNote ? tr.ticketNote[lang] : undefined,
      });
    }

    idx = j;
  }

  // Exit step
  const firstExit = toStation.exits?.[0];
  const exitLabelResult = formatVerifiedOrStaff(firstExit?.label, lang);
  const exitIdUnverified = isUnverifiedValue(firstExit?.id);
  const landmarksText = firstExit?.landmarks?.length
    ? firstExit.landmarks.join(', ')
    : toStation.landmarks?.join(', ');

  steps.push({
    id: 'step-exit',
    type: 'exit',
    stationId: toStation.id,
    stationName: toStation.name[lang],
    title:
      lang === 'mr'
        ? `${toStation.name.mr} येथे बाहेर पडा`
        : lang === 'hi'
          ? `${toStation.name.hi} पर बाहर निकलें`
          : `Exit at ${toStation.name.en}`,
    instruction: exitIdUnverified
      ? lang === 'mr'
        ? `${toStation.name.mr} येथे उतरा आणि बाहेर पडा. अचूक एक्झिट गेट क्रमांकासाठी ${ASK_STAFF_TEXT.mr}`
        : lang === 'hi'
          ? `${toStation.name.hi} पर उतरें और बाहर निकलें। सटीक निकास गेट के लिए ${ASK_STAFF_TEXT.hi}`
          : `Alight at ${toStation.name.en} and tap out at the gates. Need the exact exit gate letter? ${ASK_STAFF_TEXT.en}`
      : lang === 'mr'
        ? `${toStation.name.mr} येथे एक्झिट ${firstExit!.id} (${exitLabelResult.text}) घ्या.`
        : lang === 'hi'
          ? `${toStation.name.hi} पर निकास ${firstExit!.id} (${exitLabelResult.text}) लें।`
          : `Alight at ${toStation.name.en} and take Exit ${firstExit!.id} (${exitLabelResult.text}).`,
    detail: landmarksText
      ? `${lang === 'mr' ? 'जवळची ठिकाणे' : lang === 'hi' ? 'नजदीकी स्थान' : 'Nearby landmarks'}: ${landmarksText}`
      : undefined,
    platformText: '',
    exitText: exitIdUnverified ? ASK_STAFF_TEXT[lang] : `Exit ${firstExit!.id}`,
    needsStaffConfirmation: exitIdUnverified || exitLabelResult.isStaffFallback,
  });

  const roundedMinutes = Math.max(1, Math.round(totalMinutes));
  const recommendedLeave = arriveByHHMM
    ? calculateLeaveTime(arriveByHHMM, roundedMinutes, 10)
    : null;

  return {
    fromStation,
    toStation,
    linesUsed,
    stationPathIds,
    totalStops,
    totalMinutes: roundedMinutes,
    changesCount: changeStationNames.length,
    changeStationNames,
    verifiedDate: stationsData.metadata.verifiedDate,
    steps,
    ...(arriveByHHMM && recommendedLeave
      ? {
          arriveByPlan: {
            targetArrival: arriveByHHMM,
            recommendedLeave,
            bufferMinutes: 10,
            approximateNote:
              lang === 'mr'
                ? 'अंदाजे वेळ (१० मिनिटे बफरसह). थेट वेळापत्रकासाठी पुणे मेट्रो अ‍ॅप तपासा.'
                : lang === 'hi'
                  ? 'अनुमानित समय (10 मिनट बफर सहित)। लाइव समय के लिए पुणे मेट्रो ऐप देखें।'
                  : 'Approximate time (includes 10-min buffer). Check station boards or Pune Metro app for live train times.',
          },
        }
      : {}),
  };
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeCompassBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function bearingToCompassDir(deg: number): CompassDir {
  const dirs: CompassDir[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/**
 * Estimates Pune street/walking access travel from straight-line Haversine distance.
 * Uses a 1.25x urban road detour factor, 4.2 km/h walking speed, and 20 km/h auto/feeder speed.
 */
export function estimateStationAccessTravel(distanceKm: number): {
  roadDistanceKm: number;
  walkMinutes: number;
  autoMinutes: number;
} {
  const safeDist = Math.max(0, distanceKm);
  const roadDistanceKm = Number((safeDist * 1.25).toFixed(2));
  const walkMinutes = safeDist < 0.05 ? 1 : Math.max(1, Math.round((roadDistanceKm / 4.2) * 60));
  const autoMinutes = safeDist < 0.2 ? 2 : Math.max(2, Math.round((roadDistanceKm / 20) * 60) + 2);
  return { roadDistanceKm, walkMinutes, autoMinutes };
}

export function findNearestStations(
  stations: Station[],
  lat: number,
  lng: number,
  limit = 3
): NearestStationMatch[] {
  return stations
    .filter((s) => s.coords && Number.isFinite(s.coords.lat) && Number.isFinite(s.coords.lng))
    .map((station) => {
      const distanceKm = haversineDistanceKm(lat, lng, station.coords!.lat, station.coords!.lng);
      const { roadDistanceKm, walkMinutes, autoMinutes } = estimateStationAccessTravel(distanceKm);
      const bearingDegrees = Math.round(
        computeCompassBearing(lat, lng, station.coords!.lat, station.coords!.lng)
      );
      const compassDir = bearingToCompassDir(bearingDegrees);
      return {
        station,
        distanceKm,
        roadDistanceKm,
        walkMinutes,
        autoMinutes,
        bearingDegrees,
        compassDir,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

export interface PuneAreaPreset {
  id: string;
  label: Record<Lang, string>;
  lat: number;
  lng: number;
}

export const PUNE_AREA_PRESETS: PuneAreaPreset[] = [
  { id: 'hinjawadi', label: { en: 'Hinjawadi Ph-2', mr: 'हिंजवडी फेज-२', hi: 'हिंजवडी फेज-2' }, lat: 18.5955, lng: 73.732 },
  { id: 'wakad', label: { en: 'Wakad', mr: 'वाकड', hi: 'वाकड' }, lat: 18.5985, lng: 73.766 },
  { id: 'baner', label: { en: 'Baner', mr: 'बाणेर', hi: 'बाणेर' }, lat: 18.564, lng: 73.776 },
  { id: 'aundh', label: { en: 'Aundh / SPPU', mr: 'औंध / विद्यापीठ', hi: 'औंध / एसपीपीयू' }, lat: 18.554, lng: 73.816 },
  { id: 'shivajinagar', label: { en: 'Shivajinagar / Court', mr: 'शिवाजीनगर / कोर्ट', hi: 'शिवाजीनगर / कोर्ट' }, lat: 18.531, lng: 73.851 },
  { id: 'deccan', label: { en: 'Deccan / FC Rd', mr: 'डेक्कन / एफसी रोड', hi: 'डेक्कन / एफसी रोड' }, lat: 18.5165, lng: 73.8415 },
  { id: 'swargate', label: { en: 'Swargate', mr: 'स्वारगेट', hi: 'स्वारगेट' }, lat: 18.5015, lng: 73.863 },
  { id: 'kothrud', label: { en: 'Kothrud / Vanaz', mr: 'कोथरूड / वनाज', hi: 'कोथरूड / वनाज' }, lat: 18.507, lng: 73.806 },
  { id: 'station', label: { en: 'Pune Station', mr: 'पुणे स्टेशन', hi: 'पुणे स्टेशन' }, lat: 18.5285, lng: 73.874 },
  { id: 'viman-nagar', label: { en: 'Viman Nagar / Ramwadi', mr: 'विमाननगर / रामवाडी', hi: 'विमान नगर / रामवाडी' }, lat: 18.5635, lng: 73.913 },
  { id: 'pcmc', label: { en: 'Pimpri / PCMC', mr: 'पिंपरी / पीसीएमसी', hi: 'पिंपरी / पीसीएमसी' }, lat: 18.628, lng: 73.802 },
];

export function formatAccessDistance(distanceKm: number, lang: Lang): string {
  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round(distanceKm * 1000));
    return lang === 'mr' ? `${meters} मीटर` : lang === 'hi' ? `${meters} मीटर` : `${meters} meters`;
  }
  const rounded = distanceKm.toFixed(1);
  return lang === 'mr' ? `${rounded} किमी` : lang === 'hi' ? `${rounded} किमी` : `${rounded} km`;
}

/**
 * Generates a spoken voice-agent summary telling the rider which metro station is closest,
 * how far & how many minutes to travel to reach it, and top metro destinations from there.
 */
export function buildLocationVoiceSummary(
  analysis: LocationAnalysisResult,
  lang: Lang
): string {
  const nearest = analysis.nearestStations[0];
  if (!nearest) return '';
  const st = nearest.station;
  const distText = formatAccessDistance(nearest.roadDistanceKm, lang);
  const useWalk = nearest.walkMinutes <= 18;
  const topDestinations = analysis.destinationOptions.slice(0, 2);

  if (lang === 'mr') {
    const reach = useWalk
      ? `सुमारे ${distText} अंतरावर आहे, चालत सुमारे ${nearest.walkMinutes} मिनिटे लागतील.`
      : `सुमारे ${distText} अंतरावर आहे, रिक्षाने सुमारे ${nearest.autoMinutes} मिनिटे लागतील.`;
    const destPart = topDestinations.length
      ? ' येथून तुम्ही ' +
        topDestinations
          .map((d) => `${d.station.name.mr} (${d.totalStops} स्टॉप, अंदाजे ${d.totalMinutes} मिनिटे)`)
          .join(' किंवा ') +
        ' येथे जाऊ शकता.'
      : '';
    return `तुमच्या सर्वात जवळचे मेट्रो स्टेशन ${st.name.mr} (${st.lines.join(' / ')} लाईन) हे आहे. ते ${reach}${destPart}`;
  }

  if (lang === 'hi') {
    const reach = useWalk
      ? `लगभग ${distText} दूर है, पैदल जाने में करीब ${nearest.walkMinutes} मिनट लगेंगे।`
      : `लगभग ${distText} दूर है, ऑटो से जाने में करीब ${nearest.autoMinutes} मिनट लगेंगे।`;
    const destPart = topDestinations.length
      ? ' यहाँ से आप ' +
        topDestinations
          .map((d) => `${d.station.name.hi} (${d.totalStops} स्टॉप, लगभग ${d.totalMinutes} मिनट)`)
          .join(' या ') +
        ' जा सकते हैं।'
      : '';
    return `आपके सबसे नजदीक ${st.name.hi} मेट्रो स्टेशन (${st.lines.join(' / ')} लाइन) है। यह ${reach}${destPart}`;
  }

  const minWord = (n: number) => (n === 1 ? 'minute' : 'minutes');
  const reach = useWalk
    ? `about ${distText} by road, around ${nearest.walkMinutes} ${minWord(nearest.walkMinutes)} walk.`
    : `about ${distText} by road, around ${nearest.autoMinutes} ${minWord(nearest.autoMinutes)} by auto.`;
  const destPart = topDestinations.length
    ? ' Suggested travel from here: ' +
      topDestinations
        .map(
          (d) =>
            `${d.station.name.en} in ${d.totalStops} ${d.totalStops === 1 ? 'stop' : 'stops'} (about ${d.totalMinutes} ${minWord(d.totalMinutes)})`
        )
        .join(', or ') +
      '.'
    : '';
  return `Your closest metro station is ${st.name.en} on the ${st.lines.join(' / ')} line, ${reach}${destPart}`;
}

const KEY_HUB_DESTINATION_IDS = [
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
];

export function analyzeLocationAndOptions(
  stationsData: StationsFile,
  transfersData: TransfersFile,
  lat: number,
  lng: number,
  lang: Lang
) {
  const nearestStations = findNearestStations(stationsData.stations, lat, lng, 3);
  const primaryStation = nearestStations[0]?.station ?? null;
  const outsidePuneArea =
    nearestStations.length === 0 || nearestStations[0].distanceKm > 40;

  const destinationOptions: Array<{
    station: Station;
    totalMinutes: number;
    totalStops: number;
    changesCount: number;
    linesUsed: LineId[];
  }> = [];

  if (primaryStation) {
    const candidateIds = KEY_HUB_DESTINATION_IDS.filter((id) => {
      if (id === primaryStation.id) return false;
      if (id === primaryStation.interchangePartnerId) return false;
      return true;
    });

    const seenPartners = new Set<string>();
    for (const destId of candidateIds) {
      if (seenPartners.has(destId)) continue;
      const route = computeRoute(
        stationsData,
        transfersData,
        primaryStation.id,
        destId,
        lang
      );
      if (route) {
        if (route.toStation.interchangePartnerId) {
          seenPartners.add(route.toStation.interchangePartnerId);
        }
        destinationOptions.push({
          station: route.toStation,
          totalMinutes: route.totalMinutes,
          totalStops: route.totalStops,
          changesCount: route.changesCount,
          linesUsed: route.linesUsed,
        });
      }
      if (destinationOptions.length >= 6) break;
    }
  }

  return {
    outsidePuneArea,
    nearestStations,
    primaryStation,
    destinationOptions,
  };
}

export interface LocalVoiceResolution {
  intent: 'route' | 'map' | 'help' | 'emergency' | 'locate' | 'clarify';
  fromStationId: string | null;
  toStationId: string | null;
  route: ComputedRoute | null;
  replyText: string;
}

export function resolveLocalVoiceQuery(
  stationsData: StationsFile,
  transfersData: TransfersFile,
  rawQuery: string,
  lang: Lang,
  currentStationId?: string | null,
  locationAnalysis?: LocationAnalysisResult | null
): LocalVoiceResolution {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();

  // 1. Emergency check first
  if (
    /\b(112|emergency|medical|ambulance|police|faint|injured|fire|security)\b/i.test(qLower) ||
    /आपत्कालीन|आपात|रुग्ण|अस्वस्थ|मदत/.test(q)
  ) {
    return {
      intent: 'emergency',
      fromStationId: null,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? 'आपत्कालीन मदतीसाठी तात्काळ ११२ वर कॉल करा. आम्ही आपत्कालीन स्क्रीन उघडली आहे.'
          : lang === 'hi'
            ? 'आपातकालीन मदद के लिए तुरंत 112 पर कॉल करें। हमने इमरजेंसी स्क्रीन खोल दी है।'
            : 'For any emergency, call 112 now. Opening the Emergency Help screen.',
    };
  }

  // 1b. Nearest metro station / current location / how far to travel query
  if (
    /\b(nearest|closest|near me|nearby|where am i|my location|current location|how far|which metro|which station)\b/i.test(
      qLower
    ) ||
    /जवळचे|जवळ|कोणते स्टेशन|माझे लोकेशन|किती दूर|नजदीक|पास में|सबसे नजदीकी|मेरा स्थान/.test(q)
  ) {
    if (locationAnalysis && locationAnalysis.nearestStations.length > 0) {
      return {
        intent: 'locate',
        fromStationId: locationAnalysis.primaryStation?.id ?? null,
        toStationId: null,
        route: null,
        replyText: buildLocationVoiceSummary(locationAnalysis, lang),
      };
    }
    return {
      intent: 'locate',
      fromStationId: null,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? 'तुमच्या सर्वात जवळचे मेट्रो स्टेशन आणि प्रवास वेळ शोधत आहे.'
          : lang === 'hi'
            ? 'आपका सबसे नजदीकी मेट्रो स्टेशन और यात्रा का समय खोज रहा हूँ।'
            : 'Finding your closest Pune Metro station and travel options now.',
    };
  }

  // 2. Find station mentions ordered by index in query
  interface StationToken {
    stationId: string;
    token: string;
  }
  const tokens: StationToken[] = [];
  for (const s of stationsData.stations) {
    const candidates = [s.name.en, s.name.mr, s.name.hi, ...(s.aliases ?? [])];
    for (const c of candidates) {
      const clean = c.trim().toLowerCase();
      if (clean.length >= 3) {
        tokens.push({ stationId: s.id, token: clean });
      }
    }
  }
  // Prefer specific court names first & longer tokens first
  tokens.sort((a, b) => b.token.length - a.token.length);

  const hits: Array<{ stationId: string; index: number; end: number }> = [];
  for (const tk of tokens) {
    const idx = qLower.indexOf(tk.token);
    if (idx === -1) continue;
    const end = idx + tk.token.length;
    const overlaps = hits.some((h) => !(end <= h.index || idx >= h.end));
    if (!overlaps && !hits.some((h) => h.stationId === tk.stationId)) {
      hits.push({ stationId: tk.stationId, index: idx, end });
    }
  }
  hits.sort((a, b) => a.index - b.index);

  if (hits.length >= 2) {
    const fromId = hits[0].stationId;
    const toId = hits[1].stationId;
    const route = computeRoute(stationsData, transfersData, fromId, toId, lang);
    if (route) {
      const lineSummary = route.linesUsed.join(' → ');
      const replyText =
        lang === 'mr'
          ? `${route.fromStation.name.mr} ते ${route.toStation.name.mr} मार्ग नकाशावर तयार आहे (${lineSummary}). पहिली पायरी: ${route.steps[0]?.instruction ?? ''}`
          : lang === 'hi'
            ? `${route.fromStation.name.hi} से ${route.toStation.name.hi} का मार्ग मैप पर तैयार है (${lineSummary})। पहला कदम: ${route.steps[0]?.instruction ?? ''}`
            : `Your Metro Map route from ${route.fromStation.name.en} to ${route.toStation.name.en} is ready via ${lineSummary}. First step: ${route.steps[0]?.instruction ?? ''}`;
      return {
        intent: 'route',
        fromStationId: fromId,
        toStationId: toId,
        route,
        replyText,
      };
    }
  }

  // 3. Single station + current starting station
  const validIds = new Set(stationsData.stations.map((s) => s.id));
  if (hits.length === 1 && currentStationId && validIds.has(currentStationId) && hits[0].stationId !== currentStationId) {
    const route = computeRoute(stationsData, transfersData, currentStationId, hits[0].stationId, lang);
    if (route) {
      const lineSummary = route.linesUsed.join(' → ');
      const replyText =
        lang === 'mr'
          ? `${route.fromStation.name.mr} ते ${route.toStation.name.mr} मार्ग नकाशावर तयार आहे (${lineSummary}).`
          : lang === 'hi'
            ? `${route.fromStation.name.hi} से ${route.toStation.name.hi} का मार्ग मैप पर तैयार है (${lineSummary})।`
            : `Your Metro Map route from ${route.fromStation.name.en} to ${route.toStation.name.en} is ready via ${lineSummary}.`;
      return {
        intent: 'route',
        fromStationId: currentStationId,
        toStationId: hits[0].stationId,
        route,
        replyText,
      };
    }
  }

  // 4. Ticket / gate help
  if (
    /\b(ticket|gate|qr|card|recharge|counter|scan|fail)\b/i.test(qLower) ||
    /तिकीट|टिकट|गेट|कार्ड/.test(q)
  ) {
    return {
      intent: 'help',
      fromStationId: null,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? 'तिकीट किंवा गेटच्या मदतीसाठी जवळच्या स्टेशन तिकीट खिडकीवर जा किंवा स्टेशन कर्मचाऱ्यांना विचारा. आम्ही मदत पान उघडले आहे.'
          : lang === 'hi'
            ? 'टिकट या गेट की समस्या के लिए स्टेशन टिकट काउंटर पर जाएं या स्टेशन स्टाफ से पूछें। हमने सहायता पेज खोल दिया है।'
            : 'For ticket or gate issues, visit the station ticket counter or ask station staff. Opening Ticket & Gate Help.',
    };
  }

  // 5. Civil Court / Interchange question
  if (
    /\b(change|interchange|transfer|bridge|fob|civil court|district court)\b/i.test(qLower) ||
    /बदल|बदलना|इंटरचेंज|जिल्हा न्यायालय|सिव्हिल कोर्ट|फुट/.test(q)
  ) {
    return {
      intent: 'clarify',
      fromStationId: hits[0]?.stationId ?? null,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? 'जिल्हा न्यायालय (पिंक लाईन ३) आणि सिव्हिल कोर्ट (पर्पल व अ‍ॅक्वा लाईन) सुमारे १५० मीटर पादचारी पुलाने जोडलेली आहेत. फलाटासाठी स्टेशन कर्मचाऱ्यांना विचारा.'
          : lang === 'hi'
            ? 'जिला न्यायालय (पिंक लाइन 3) और सिविल कोर्ट (पर्पल व एक्वा लाइन) लगभग 150 मीटर फुट ओवरब्रिज से जुड़े हैं। प्लेटफॉर्म की पुष्टि के लिए स्टेशन स्टाफ से पूछें।'
            : 'Line 3 (Pink) stops at District Court, while Purple (underground) and Aqua (elevated) meet at Civil Court Interchange across a ~150 m Foot Overbridge. Check signs or ask station staff for platform confirmation.',
    };
  }

  // 6. Map view request
  if (/\b(map|all lines|network|route map)\b/i.test(qLower) || /नकाशा|मैप|सर्व लाईन/.test(q)) {
    return {
      intent: 'map',
      fromStationId: null,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? 'पुणे मेट्रोचा संपूर्ण मार्ग नकाशा उघडला आहे.'
          : lang === 'hi'
            ? 'पुणे मेट्रो का पूरा नेटवर्क मैप खोल दिया गया है।'
            : 'Opening the full Pune Metro All-Lines visual map.',
    };
  }

  // 7. Verified station info or clarification
  if (hits.length === 1) {
    const st = stationsData.stations.find((s) => s.id === hits[0].stationId)!;
    const liftInfo = st.lifts && st.lifts.length > 0 ? st.lifts[0] : ASK_STAFF_TEXT[lang];
    return {
      intent: 'clarify',
      fromStationId: st.id,
      toStationId: null,
      route: null,
      replyText:
        lang === 'mr'
          ? `${st.name.mr} (${st.lines.join(' / ')}). लिफ्ट माहिती: ${liftInfo}. प्रवास मार्ग पाहण्यासाठी दोन स्टेशने सांगा.`
          : lang === 'hi'
            ? `${st.name.hi} (${st.lines.join(' / ')})। लिफ्ट जानकारी: ${liftInfo}। रास्ता देखने के लिए शुरुआती और गंतव्य स्टेशन बताएं।`
            : `${st.name.en} is on the ${st.lines.join(' / ')} line. Lifts: ${liftInfo}. Tell me your destination station to open the Metro Map route.`,
    };
  }

  return {
    intent: 'clarify',
    fromStationId: null,
    toStationId: null,
    route: null,
    replyText:
      lang === 'mr'
        ? 'कृपया दोन स्टेशनांची नावे सांगा, उदा. "औंध ते स्वारगेट", किंवा स्टेशन कर्मचाऱ्यांना विचारा.'
        : lang === 'hi'
          ? 'कृपया दो स्टेशनों के नाम बताएं, जैसे "औंध से स्वारगेट", या स्टेशन स्टाफ से पूछें।'
          : 'Please name your start and destination stations (for example, "Aundh to Swargate"), or ask station staff.',
  };
}

/**
 * Generates a calm, numbered plain-language route summary directly from verified route steps.
 */
export function buildDeterministicRouteSummary(route: ComputedRoute, lang: Lang): string {
  const header =
    lang === 'mr'
      ? `${route.fromStation.name.mr} ते ${route.toStation.name.mr} (${route.linesUsed.join(' → ')}):`
      : lang === 'hi'
        ? `${route.fromStation.name.hi} से ${route.toStation.name.hi} (${route.linesUsed.join(' → ')}):`
        : `${route.fromStation.name.en} to ${route.toStation.name.en} (${route.linesUsed.join(' → ')}):`;

  const lines = route.steps.map((step, i) => {
    const extra = step.platformText
      ? ` (${step.platformText})`
      : step.exitText
        ? ` (${step.exitText})`
        : '';
    return `${i + 1}. ${step.instruction}${extra}`;
  });

  return [header, ...lines].join('\n');
}

export interface EmergencyGuidePayload {
  category: string;
  first_action: string;
  approved_steps: string[];
  operator_script: string[];
  disclaimer: string;
}

/**
 * Deterministic emergency category classifier and operator script builder from verified emergency.json data.
 */
export function resolveLocalEmergencyGuide(
  emergencyData: EmergencyFile,
  stationsData: StationsFile,
  rawText: string,
  stationId: string,
  platform: string,
  lang: Lang
): EmergencyGuidePayload {
  const q = rawText.trim();
  const qLower = q.toLowerCase();

  let categoryId = 'unclear';
  if (
    /\b(lift|elevator|stuck|trapped|door)\b/i.test(qLower) ||
    /लिफ्ट|अडक|फंस/.test(q)
  ) {
    categoryId = 'lift_trapped';
  } else if (
    /\b(faint|fainted|chest|pain|breath|bleed|injured|injury|medical|sick|dizzy|heart|fall|unconscious|ambulance)\b/i.test(
      qLower
    ) ||
    /चक्कर|दुख|जखम|रुग्ण|बेहोश|अस्वस्थ|दर्द/.test(q)
  ) {
    categoryId = 'medical_emergency';
  } else if (
    /\b(unsafe|harass|follow|threat|fight|police|attack|stalk|steal|rob|danger)\b/i.test(qLower) ||
    /असुरक्षित|त्रास|धोका|छेड़छाड़|मारा|चोरी/.test(q)
  ) {
    categoryId = 'safety_harassment';
  } else if (
    /\b(lost|missing|child|kid|senior|elder|elderly|mother|father|grandmother|grandfather|separated)\b/i.test(
      qLower
    ) ||
    /हरवल|खो|मूल|बच्चा|ज्येष्ठ|बुजुर्ग|आजी|आजोबा/.test(q)
  ) {
    categoryId = 'lost_senior_child';
  }

  const chosen =
    emergencyData.categories.find((c) => c.id === categoryId) ??
    emergencyData.categories[emergencyData.categories.length - 1];

  const station = stationsData.stations.find((s) => s.id === stationId);
  const stationLabel = station ? station.name[lang] : 'Pune Metro Station';
  const areaLabel = platform.trim() || (lang === 'mr' ? 'निर्दिष्ट नाही' : lang === 'hi' ? 'निर्दिष्ट नहीं' : 'Not specified');

  const firstAction =
    lang === 'mr'
      ? 'आत्ता ११२ वर कॉल करा.'
      : lang === 'hi'
        ? 'अभी 112 पर कॉल करें।'
        : chosen?.firstAction || 'Call 112 now.';

  const operatorScript =
    lang === 'mr'
      ? [
          `स्टेशन: ${stationLabel}`,
          `फलाट / परिसर: ${areaLabel}`,
          `स्थिती: ${q}`,
        ]
      : lang === 'hi'
        ? [
            `स्टेशन: ${stationLabel}`,
            `प्लेटफॉर्म / क्षेत्र: ${areaLabel}`,
            `स्थिति: ${q}`,
          ]
        : [
            `Station: ${stationLabel}`,
            `Platform / Area: ${areaLabel}`,
            `Situation: ${q}`,
          ];

  return {
    category: chosen?.id ?? 'unclear',
    first_action: firstAction,
    approved_steps: chosen?.approvedSteps ?? [],
    operator_script: operatorScript,
    disclaimer: emergencyData.disclaimer[lang],
  };
}


