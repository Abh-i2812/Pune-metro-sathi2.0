import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASK_STAFF_TEXT,
  analyzeLocationAndOptions,
  buildDeterministicRouteSummary,
  buildLocationVoiceSummary,
  calculateLeaveTime,
  computeRoute,
  estimateStationAccessTravel,
  formatVerifiedOrStaff,
  isUnverifiedValue,
  resolveLocalEmergencyGuide,
  resolveLocalVoiceQuery,
  searchStations,
} from './routeEngine';
import type { EmergencyFile, StationsFile, TransfersFile } from '../types/metro';

const stationsData: StationsFile = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/stations.json'), 'utf8')
);
const transfersData: TransfersFile = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/transfers.json'), 'utf8')
);
const emergencyData: EmergencyFile = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/emergency.json'), 'utf8')
);

test('data integrity: all 3 Pune Metro lines and expected station counts are loaded', () => {
  const pink = stationsData.stations.filter((s) => s.lines.includes('Pink'));
  const purple = stationsData.stations.filter((s) => s.lines.includes('Purple'));
  const aqua = stationsData.stations.filter((s) => s.lines.includes('Aqua'));
  assert.equal(pink.length, 23);
  assert.equal(purple.length, 14);
  assert.equal(aqua.length, 16);
});

test('verify marker detection returns Ask station staff fallback in all 3 languages', () => {
  assert.equal(isUnverifiedValue('[verify]'), true);
  assert.equal(isUnverifiedValue('Platform 2 [verify]'), true);
  assert.equal(isUnverifiedValue('Platform 1'), false);

  assert.equal(formatVerifiedOrStaff('[verify]', 'en').text, ASK_STAFF_TEXT.en);
  assert.equal(formatVerifiedOrStaff('[verify]', 'mr').text, ASK_STAFF_TEXT.mr);
  assert.equal(formatVerifiedOrStaff('[verify]', 'hi').text, ASK_STAFF_TEXT.hi);
});

test('route engine computes District Court (Line 3) to Swargate with FOB transfer and Purple Line', () => {
  const route = computeRoute(stationsData, transfersData, 'district-court-line3', 'swargate', 'en');
  assert.ok(route);
  assert.deepEqual(route.linesUsed, ['Pink', 'Purple']);
  assert.equal(route.changesCount, 1);
  assert.equal(route.totalStops, 3); // Civil Court -> Kasba Peth -> Mandai -> Swargate
  assert.ok(route.steps.some((s) => s.type === 'transfer' && s.instruction.includes('Foot Overbridge')));
  // Unverified platforms and exits must say Ask station staff
  assert.ok(route.steps.some((s) => s.platformText.includes('Ask station staff.')));
});

test('route engine computes Maan to Ramwadi across Pink -> FOB -> Aqua lines', () => {
  const route = computeRoute(stationsData, transfersData, 'maan', 'ramwadi', 'en');
  assert.ok(route);
  assert.deepEqual(route.linesUsed, ['Pink', 'Aqua']);
  assert.equal(route.changesCount, 1);
  assert.equal(route.totalStops, 22 + 7); // 22 Pink stops + 7 Aqua stops
});

test('route engine computes single-line route Aundh to SPPU without unnecessary transfer', () => {
  const route = computeRoute(stationsData, transfersData, 'aundh', 'sppu', 'mr');
  assert.ok(route);
  assert.deepEqual(route.linesUsed, ['Pink']);
  assert.equal(route.changesCount, 0);
  assert.equal(route.totalStops, 2);
});

test('route engine computes Purple to Aqua interchange at Civil Court', () => {
  const route = computeRoute(stationsData, transfersData, 'pcmc', 'vanaz', 'hi');
  assert.ok(route);
  assert.deepEqual(route.linesUsed, ['Purple', 'Aqua']);
  assert.equal(route.changesCount, 1);
});

test('arrive-by calculator subtracts travel time and 10-minute buffer', () => {
  assert.equal(calculateLeaveTime('10:00', 35, 10), '09:15');
  assert.equal(calculateLeaveTime('00:15', 20, 10), '23:45');
});

test('adding a dummy station to stations.json data dynamically works with zero code changes', () => {
  const cloned: StationsFile = JSON.parse(JSON.stringify(stationsData));
  cloned.stations.push({
    id: 'test-new-stop',
    name: { en: 'Test New Stop', mr: 'चाचणी स्थानक', hi: 'टेस्ट नया स्टॉप' },
    lines: ['Purple'],
    order: { Purple: 15 },
    verified: { date: '2026-12-02', source: 'unit test', status: 'partial' },
  });
  const route = computeRoute(cloned, transfersData, 'swargate', 'test-new-stop', 'en');
  assert.ok(route);
  assert.equal(route.totalStops, 1);
  assert.equal(route.toStation.name.en, 'Test New Stop');
});

test('searchStations finds stations by English, Marathi, Hindi, and aliases', () => {
  assert.ok(searchStations(stationsData.stations, 'Civil Court').length >= 2);
  assert.ok(searchStations(stationsData.stations, 'Balewadi Stadium').some((s) => s.id === 'balewadi-stadium'));
  assert.ok(searchStations(stationsData.stations, 'स्वारगेट').some((s) => s.id === 'swargate'));
});

test('location analytics detects nearest station near Civil Court and generates destination options', async () => {
  const { analyzeLocationAndOptions, findNearestStations } = await import('./routeEngine');
  const nearCivilCourt = findNearestStations(stationsData.stations, 18.5306, 73.8527, 3);
  assert.equal(nearCivilCourt[0].station.id, 'civil-court');
  assert.ok(nearCivilCourt[0].distanceKm < 0.2);

  const analysis = analyzeLocationAndOptions(stationsData, transfersData, 18.5535, 73.8255, 'en');
  assert.equal(analysis.outsidePuneArea, false);
  assert.equal(analysis.primaryStation?.id, 'sppu');
  assert.ok(analysis.destinationOptions.length >= 4);
  assert.ok(analysis.destinationOptions.some((d) => d.station.id === 'swargate'));

  const farAway = analyzeLocationAndOptions(stationsData, transfersData, 37.7749, -122.4194, 'en');
  assert.equal(farAway.outsidePuneArea, true);
});

test('local voice query resolver computes routes and Civil Court guidance accurately', async () => {
  const { resolveLocalVoiceQuery } = await import('./routeEngine');
  const routeRes = resolveLocalVoiceQuery(
    stationsData,
    transfersData,
    'District Court to Swargate',
    'en'
  );
  assert.equal(routeRes.intent, 'route');
  assert.ok(routeRes.route);
  assert.equal(routeRes.route?.fromStation.id, 'district-court-line3');
  assert.equal(routeRes.route?.toStation.id, 'swargate');

  const changeRes = resolveLocalVoiceQuery(
    stationsData,
    transfersData,
    'How do I change at Civil Court?',
    'en'
  );
  assert.equal(changeRes.intent, 'clarify');
  assert.ok(changeRes.replyText.includes('150 m'));

  const helpRes = resolveLocalVoiceQuery(
    stationsData,
    transfersData,
    'My ticket gate did not open',
    'en'
  );
  assert.equal(helpRes.intent, 'help');
});

test('deterministic route summary and local emergency guide fallbacks work offline', () => {
  const route = computeRoute(stationsData, transfersData, 'district-court-line3', 'swargate', 'en');
  assert.ok(route);
  const summary = buildDeterministicRouteSummary(route, 'en');
  assert.ok(summary.includes('Swargate'));
  assert.ok(summary.includes('Ask station staff.'));

  const emergencyGuide = resolveLocalEmergencyGuide(
    emergencyData,
    stationsData,
    'Someone fainted near the platform',
    'civil-court',
    'Platform 1',
    'en'
  );
  assert.equal(emergencyGuide.category, 'medical_emergency');
  assert.ok(emergencyGuide.first_action.includes('112'));
  assert.ok(emergencyGuide.approved_steps.length > 0);
  assert.equal(emergencyGuide.operator_script.length, 3);
});

test('closest-station formula computes road distance, walk/auto minutes, compass dir, and voice summary', () => {
  const est = estimateStationAccessTravel(0.8);
  assert.equal(est.roadDistanceKm, 1);
  assert.equal(est.walkMinutes, 14);
  assert.equal(est.autoMinutes, 5);

  const analysis = analyzeLocationAndOptions(stationsData, transfersData, 18.554, 73.816, 'en');
  assert.ok(analysis.primaryStation);
  const nearest = analysis.nearestStations[0];
  assert.ok(nearest.roadDistanceKm >= nearest.distanceKm);
  assert.ok(nearest.walkMinutes >= 1);
  assert.ok(nearest.autoMinutes >= 2);
  assert.ok(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(nearest.compassDir));

  const voiceEn = buildLocationVoiceSummary(analysis, 'en');
  assert.ok(voiceEn.includes(analysis.primaryStation.name.en));
  assert.ok(voiceEn.includes('stops'));

  const voiceMr = buildLocationVoiceSummary(analysis, 'mr');
  assert.ok(voiceMr.includes(analysis.primaryStation.name.mr));

  const locateQueryWithData = resolveLocalVoiceQuery(
    stationsData,
    transfersData,
    'Which metro station is nearest to me?',
    'en',
    analysis.primaryStation.id,
    analysis
  );
  assert.equal(locateQueryWithData.intent, 'locate');
  assert.equal(locateQueryWithData.fromStationId, analysis.primaryStation.id);
  assert.ok(locateQueryWithData.replyText.includes(analysis.primaryStation.name.en));

  const locateQueryNoData = resolveLocalVoiceQuery(
    stationsData,
    transfersData,
    'माझ्या जवळचे मेट्रो स्टेशन कोणते?',
    'mr'
  );
  assert.equal(locateQueryNoData.intent, 'locate');
  assert.equal(locateQueryNoData.fromStationId, null);
});

