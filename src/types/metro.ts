export type Lang = 'en' | 'mr' | 'hi';

export type LineId = 'Pink' | 'Purple' | 'Aqua';

export interface LocalizedText {
  en: string;
  mr: string;
  hi: string;
}

export interface LineInfo {
  id: LineId;
  name: LocalizedText;
  color: string;
  textColor: string;
  note: LocalizedText;
  avgMinutesPerStop: number;
}

export interface PlatformInfo {
  line: LineId;
  platform: string;
  towards: string;
}

export interface ExitInfo {
  id: string;
  label: string;
  landmarks: string[];
}

export interface Station {
  id: string;
  name: LocalizedText;
  aliases?: string[];
  lines: LineId[];
  order: Partial<Record<LineId, number>>;
  isTerminal?: boolean;
  isInterchange?: boolean;
  isEventStop?: boolean;
  interchangePartnerId?: string;
  level?: string;
  depthMeters?: number;
  address?: string;
  accessSides?: string[];
  landmarks?: string[];
  helpPoints?: string[];
  customerCare?: string;
  lifts?: string[];
  toilets?: string[];
  platforms?: PlatformInfo[];
  exits?: ExitInfo[];
  coords?: {
    lat: number;
    lng: number;
  };
  verified: {
    date: string;
    source: string;
    status: string;
  };
}

export type CompassDir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface NearestStationMatch {
  station: Station;
  distanceKm: number;
  roadDistanceKm: number;
  walkMinutes: number;
  autoMinutes: number;
  bearingDegrees: number;
  compassDir: CompassDir;
}

export interface DestinationOption {
  station: Station;
  totalMinutes: number;
  totalStops: number;
  changesCount: number;
  linesUsed: LineId[];
}

export interface LocationAnalysisResult {
  outsidePuneArea: boolean;
  nearestStations: NearestStationMatch[];
  primaryStation: Station | null;
  destinationOptions: DestinationOption[];
  userCoords?: {
    lat: number;
    lng: number;
    source: 'gps' | 'network' | 'area';
  };
}

export interface StationsFile {
  metadata: {
    version: string;
    verifiedDate: string;
    source: string;
    note: string;
  };
  lines: LineInfo[];
  stations: Station[];
}

export interface TransferWalkStep {
  text: LocalizedText;
  verified: boolean;
}

export interface TransferInfo {
  id: string;
  from: string;
  to: string;
  bidirectional?: boolean;
  betweenLines?: LineId[];
  walkMinutes: number;
  distanceMetersReported?: string;
  ticketNote?: LocalizedText;
  walkSteps: TransferWalkStep[];
  verified: {
    date: string;
    status: string;
  };
}

export interface TransfersFile {
  verifiedDate: string;
  transfers: TransferInfo[];
}

export interface RouteStep {
  id: string;
  type: 'enter' | 'board' | 'ride' | 'transfer' | 'exit';
  lineId?: LineId;
  lineColor?: string;
  title: string;
  instruction: string;
  detail?: string;
  stationId: string;
  stationName: string;
  towards?: string;
  platformText: string;
  exitText?: string;
  needsStaffConfirmation: boolean;
  staffReason?: string;
  stopsCount?: number;
  estimatedMinutes?: number;
}

export interface ComputedRoute {
  fromStation: Station;
  toStation: Station;
  linesUsed: LineId[];
  stationPathIds: string[];
  totalStops: number;
  totalMinutes: number;
  changesCount: number;
  changeStationNames: string[];
  verifiedDate: string;
  steps: RouteStep[];
  arriveByPlan?: {
    targetArrival: string;
    recommendedLeave: string;
    bufferMinutes: number;
    approximateNote: string;
  };
}

export interface ServiceIssue {
  id: string;
  title: LocalizedText;
  steps: Record<Lang, string[]>;
  whereToGo: LocalizedText;
  messageTemplate: LocalizedText;
}

export interface ServiceContact {
  name: LocalizedText;
  type: 'in_person' | 'phone' | 'whatsapp';
  detail?: LocalizedText;
  value?: string;
  tel?: string;
  verify?: boolean;
  verifiedDate: string;
}

export interface ContactsFile {
  verifiedDate: string;
  issues: ServiceIssue[];
  contacts: ServiceContact[];
}

export interface EmergencyNumber {
  id: string;
  name: LocalizedText;
  number: string;
  display?: string;
  primary?: boolean;
  verified: string;
}

export interface EmergencyCategory {
  id: string;
  label: LocalizedText;
  firstAction: string;
  approvedSteps: string[];
}

export interface EmergencyFile {
  verifiedDate: string;
  disclaimer: LocalizedText;
  metroButtonsInfo: LocalizedText;
  numbers: EmergencyNumber[];
  categories: EmergencyCategory[];
}
