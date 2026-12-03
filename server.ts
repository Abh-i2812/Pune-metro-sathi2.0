import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  type FunctionDeclaration,
  GoogleGenAI,
  type LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import {
  ASK_STAFF_TEXT,
  NOT_SURE_PHOTO_TEXT,
  analyzeLocationAndOptions,
  buildDeterministicRouteSummary,
  computeRoute,
  resolveLocalEmergencyGuide,
  resolveLocalVoiceQuery,
} from './src/utils/routeEngine';
import type {
  ContactsFile,
  EmergencyFile,
  Lang,
  StationsFile,
  TransfersFile,
} from './src/types/metro';

dotenv.config({ path: '.env.local', quiet: true });
dotenv.config({ quiet: true });

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const PRIMARY_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = 'gemini-2.5-flash';
const TTS_MODEL = process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-lite-tts';
const TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || 'gemini-3.5-transcribe';
const LIVE_MODEL = process.env.GEMINI_LIVE_MODEL?.trim() || 'gemini-3.8-live';

function readJsonData<T>(filename: string): T {
  const safePath = path.resolve(DATA_DIR, filename);
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data path');
  }
  return JSON.parse(fs.readFileSync(safePath, 'utf8')) as T;
}

function loadAllData() {
  const stations = readJsonData<StationsFile>('stations.json');
  const transfers = readJsonData<TransfersFile>('transfers.json');
  const contacts = readJsonData<ContactsFile>('contacts.json');
  const emergency = readJsonData<EmergencyFile>('emergency.json');
  const civilCourt = readJsonData<Record<string, unknown>>('civil_court.json');
  return { stations, transfers, contacts, emergency, civilCourt };
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
    },
  });
}

async function generateTextWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  timeoutMs = 12000
) {
  try {
    return await withTimeout(
      ai.models.generateContent({
        model: PRIMARY_TEXT_MODEL,
        ...params,
      }),
      timeoutMs
    );
  } catch (err) {
    if (PRIMARY_TEXT_MODEL === FALLBACK_TEXT_MODEL) throw err;
    const fallbackConfig = params.config
      ? { ...params.config, thinkingConfig: undefined }
      : undefined;
    return await withTimeout(
      ai.models.generateContent({
        model: FALLBACK_TEXT_MODEL,
        ...params,
        config: fallbackConfig,
      }),
      timeoutMs
    );
  }
}

function normalizeLang(lang: unknown): Lang {
  if (lang === 'mr' || lang === 'hi' || lang === 'en') return lang;
  return 'en';
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
]);

async function withTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Request timed out')), ms)
    ),
  ]);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Verify data files load cleanly on startup
  loadAllData();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getAiClient()) });
  });

  app.get('/api/capabilities', (_req, res) => {
    res.json({
      aiConfigured: Boolean(getAiClient()),
      mode: 'server',
    });
  });

  // Always reads live from /data so editing stations.json needs zero code change
  app.get('/api/data', (_req, res) => {
    try {
      const data = loadAllData();
      res.json(data);
    } catch (err) {
      console.error('Failed to load metro data:', err);
      res.status(500).json({ error: 'Unable to load station data files.' });
    }
  });

  app.get('/api/stations', (_req, res) => {
    try {
      const { stations } = loadAllData();
      res.json(stations);
    } catch {
      res.status(500).json({ error: 'Unable to load stations.' });
    }
  });

  app.post('/api/route', (req, res) => {
    try {
      const { from, to, lang, arriveBy } = req.body ?? {};
      if (typeof from !== 'string' || typeof to !== 'string') {
        res.status(400).json({ error: 'Both from and to station IDs are required.' });
        return;
      }
      const { stations, transfers } = loadAllData();
      const route = computeRoute(
        stations,
        transfers,
        from,
        to,
        normalizeLang(lang),
        typeof arriveBy === 'string' ? arriveBy : undefined
      );
      if (!route) {
        res.status(404).json({ error: 'No verified route found between these stations.' });
        return;
      }
      res.json({ route });
    } catch (err) {
      console.error('Route computation error:', err);
      res.status(500).json({ error: 'Route calculation failed.' });
    }
  });

  app.post('/api/locate-gps', (req, res) => {
    try {
      const { lat, lng, lang } = req.body ?? {};
      if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
        return;
      }
      const { stations, transfers } = loadAllData();
      const analysis = analyzeLocationAndOptions(stations, transfers, lat, lng, normalizeLang(lang));
      res.json(analysis);
    } catch (err) {
      console.error('locate-gps error:', err);
      res.status(500).json({ error: 'Could not analyze current location.' });
    }
  });

  app.post('/api/describe-route', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const route = req.body?.route;
    if (!route || !Array.isArray(route.steps)) {
      res.status(400).json({ error: 'Computed route data is required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.json({
        summary: buildDeterministicRouteSummary(route, lang),
        source: 'local',
      });
      return;
    }

    try {
      const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';
      const prompt = `Summarize this exact Pune Metro route in ${langName} for a rider (especially helpful and respectful for an elderly passenger) in 3 to 5 short numbered steps.
RULES:
- Use ONLY the provided route data.
- Never invent platform numbers, exit letters, train times, or stations.
- Where a step says "Ask station staff", repeat that exact advice.
- Keep station names faithful to the data.

Route data:
${JSON.stringify({
  from: route.fromStation?.name?.[lang],
  to: route.toStation?.name?.[lang],
  totalMinutes: route.totalMinutes,
  changesCount: route.changesCount,
  steps: route.steps.map((s: Record<string, unknown>) => ({
    title: s.title,
    instruction: s.instruction,
    platformText: s.platformText,
    exitText: s.exitText,
  })),
})}`;

      const response = await generateTextWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'You are Pune Metro Saathi, a calm, respectful transit guide for Pune Metro riders including senior citizens. Never invent platforms, exits, or stations.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ summary: (response.text ?? '').trim() || buildDeterministicRouteSummary(route, lang), source: 'gemini' });
    } catch (err) {
      console.error('describe-route error:', err);
      res.json({
        summary: buildDeterministicRouteSummary(route, lang),
        source: 'local',
      });
    }
  });

  app.post('/api/locate-photo', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const { imageBase64, mimeType, mode } = req.body ?? {};
    if (
      typeof imageBase64 !== 'string' ||
      !imageBase64.length ||
      typeof mimeType !== 'string' ||
      !ALLOWED_IMAGE_MIMES.has(mimeType.toLowerCase())
    ) {
      res.status(400).json({ error: 'Valid base64 image and image mimeType are required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        matched_station_id: null,
        confidence: 0,
        evidence: '',
        next_question: NOT_SURE_PHOTO_TEXT[lang],
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    try {
      const { stations, civilCourt } = loadAllData();
      const candidates = stations.stations.map((s) => ({
        id: s.id,
        en: s.name.en,
        mr: s.name.mr,
        lines: s.lines,
        landmarks: s.landmarks ?? [],
        aliases: s.aliases ?? [],
      }));

      const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';
      const prompt =
        mode === 'surroundings'
          ? `The rider took a photo of their surroundings to find where they are near Pune Metro.
Match ONLY to the candidate station list below (and Civil Court zones if near District Court / Civil Court).
Do NOT describe people. If confidence is below 0.70 or you cannot clearly match a station sign or landmark from the list, set matched_station_id to null and set next_question in ${langName} to "${NOT_SURE_PHOTO_TEXT[lang]}".
Respond in ${langName} for evidence, next_question, and guidance_steps (max 3 short steps using only verified facts, saying "${ASK_STAFF_TEXT[lang]}" for unverified exits/platforms).

Candidates:
${JSON.stringify(candidates)}

Civil Court zones:
${JSON.stringify((civilCourt as { zones?: unknown }).zones ?? [])}`
          : `Read this photo of a Pune Metro station name board, platform sign, or exit sign.
Match ONLY to one station ID from the candidate list below.
Do NOT guess. If the board is unreadable, blurry, or confidence is below 0.70, set matched_station_id to null and set next_question in ${langName} to "${NOT_SURE_PHOTO_TEXT[lang]}".
Write evidence and next_question in ${langName}.

Candidates:
${JSON.stringify(candidates)}`;

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const response = await generateTextWithFallback(
        ai,
        {
          contents: {
            parts: [
              { inlineData: { mimeType, data: cleanBase64 } },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              'You are Pune Metro Saathi photo helper. Never invent stations or guess when uncertain. Photos are processed in memory and never stored.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matched_station_id: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'Exact ID from candidates list, or null if unsure.',
                },
                matched_exit_id: {
                  type: Type.STRING,
                  nullable: true,
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Confidence score from 0 to 1.',
                },
                evidence: {
                  type: Type.STRING,
                  description: 'Text or landmark observed in the photo.',
                },
                next_question: {
                  type: Type.STRING,
                  description: 'Helpful next prompt or "Not sure. Try another photo."',
                },
                guidance_steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Up to 3 short verified steps if surroundings mode.',
                },
              },
              required: ['confidence', 'evidence', 'next_question'],
            },
          },
        },
        14000
      );

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        matched_station_id?: string | null;
        matched_exit_id?: string | null;
        confidence?: number;
        evidence?: string;
        next_question?: string;
        guidance_steps?: string[];
      };

      const validIds = new Set(stations.stations.map((s) => s.id));
      const confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0;
      const isValidStation =
        typeof parsed.matched_station_id === 'string' &&
        validIds.has(parsed.matched_station_id) &&
        confidence >= 0.7;

      if (!isValidStation) {
        res.json({
          matched_station_id: null,
          matched_exit_id: null,
          confidence,
          evidence: parsed.evidence || '',
          next_question: NOT_SURE_PHOTO_TEXT[lang],
          guidance_steps: [],
        });
        return;
      }

      const matchedStation = stations.stations.find(
        (s) => s.id === parsed.matched_station_id
      )!;
      res.json({
        matched_station_id: matchedStation.id,
        matched_station_name: matchedStation.name[lang],
        matched_exit_id: parsed.matched_exit_id ?? null,
        confidence,
        evidence: parsed.evidence || '',
        next_question: parsed.next_question || '',
        guidance_steps: Array.isArray(parsed.guidance_steps) ? parsed.guidance_steps.slice(0, 3) : [],
      });
    } catch (err) {
      console.error('locate-photo error:', err);
      res.status(502).json({
        matched_station_id: null,
        confidence: 0,
        evidence: '',
        next_question: NOT_SURE_PHOTO_TEXT[lang],
        error: 'Could not read photo right now.',
      });
    }
  });

  // Low-latency streaming TTS endpoint (raw 24kHz L16 PCM)
  app.post('/api/speak-stream', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const speed = req.body?.speed === 'normal' ? 'normal' : 'slow';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1500) {
      res.status(400).json({ error: 'Text (1-1500 characters) is required for voice speech.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(204).end();
      return;
    }

    try {
      const pace = speed === 'slow' ? 'Calm, slow, unhurried, and crystal-clear' : 'Warm, natural, and clear';
      const langDesc = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'Indian English';
      const styleHint = `${pace} female ${langDesc} metro guide voice speaking gently and respectfully to riders and senior citizens.`;

      const responseStream = await ai.models.generateContentStream({
        model: TTS_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: styleHint,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      let headersWritten = false;
      let sentAny = false;
      for await (const chunk of responseStream) {
        if (res.writableEnded || res.destroyed) break;
        const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (data) {
          if (!headersWritten) {
            res.setHeader('Content-Type', 'application/octet-stream');
            res.setHeader('Cache-Control', 'no-cache');
            headersWritten = true;
          }
          sentAny = true;
          res.write(Buffer.from(data, 'base64'));
        }
      }

      if (!sentAny && !res.headersSent) {
        res.status(204).end();
        return;
      }
      res.end();
    } catch (err) {
      console.error('speak-stream error:', err);
      if (!res.headersSent) {
        res.status(204).end();
      } else {
        res.end();
      }
    }
  });

  // Unary WAV TTS endpoint fallback: warm, clear voice assistance
  app.post('/api/speak', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const speed = req.body?.speed === 'normal' ? 'normal' : 'slow';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1500) {
      res.status(400).json({ error: 'Text (1-1500 characters) is required for voice speech.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.json({ audioBase64: null, fallback: 'browser' });
      return;
    }

    try {
      const pace = speed === 'slow' ? 'Calm, slow, unhurried, and crystal-clear' : 'Warm, natural, and clear';
      const styleHint =
        lang === 'mr'
          ? `${pace} female Marathi metro guide voice speaking gently to a senior citizen.`
          : lang === 'hi'
            ? `${pace} female Hindi metro guide voice speaking gently to a senior citizen.`
            : `${pace} female Indian English metro guide voice speaking gently to a senior citizen.`;

      const response = await withTimeout(
        ai.models.generateContent({
          model: TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: styleHint,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        14000
      );

      const audioBase64 =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.json({ audioBase64: null, fallback: 'browser' });
        return;
      }

      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      console.error('speak error:', err);
      res.json({ audioBase64: null, fallback: 'browser' });
    }
  });

  // Direct Gemini Voice & App Assistant ("Gemini Direct on App"): resolves routes, opens map/help/emergency, or answers verified questions
  app.post('/api/voice-navigate', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const { audioBase64, mimeType, transcript, currentStationId, locationAnalysis } = req.body ?? {};
    const { stations, transfers, civilCourt } = loadAllData();
    const initialQuery = typeof transcript === 'string' ? transcript.trim() : '';

    const ai = getAiClient();
    if (!ai) {
      if (initialQuery) {
        const local = resolveLocalVoiceQuery(
          stations,
          transfers,
          initialQuery,
          lang,
          typeof currentStationId === 'string' ? currentStationId : null,
          locationAnalysis ?? null
        );
        res.json({ transcript: initialQuery, ...local });
        return;
      }
      res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      return;
    }

    let userQuery = initialQuery;
    try {
      if (!userQuery && typeof audioBase64 === 'string' && audioBase64.length > 0) {
        const audioMime =
          typeof mimeType === 'string' && !ALLOWED_IMAGE_MIMES.has(mimeType.toLowerCase()) && ALLOWED_AUDIO_MIMES.has(mimeType.toLowerCase())
            ? mimeType
            : 'audio/webm';
        const cleanAudio = audioBase64.replace(/^data:[^;]+;base64,/, '');
        let transcribeResp;
        try {
          transcribeResp = await withTimeout(
            ai.models.generateContent({
              model: TRANSCRIBE_MODEL,
              contents: {
                parts: [
                  { inlineData: { mimeType: audioMime, data: cleanAudio } },
                  {
                    text: 'Transcribe the rider speaking in English, Marathi, or Hindi accurately.',
                  },
                ],
              },
            }),
            12000
          );
        } catch {
          transcribeResp = await withTimeout(
            ai.models.generateContent({
              model: FALLBACK_TEXT_MODEL,
              contents: {
                parts: [
                  { inlineData: { mimeType: audioMime, data: cleanAudio } },
                  {
                    text: 'Transcribe the rider speaking in English, Marathi, or Hindi accurately. Return only the transcription text.',
                  },
                ],
              },
            }),
            12000
          );
        }
        userQuery = (transcribeResp.text ?? '').trim();
      }

      if (!userQuery) {
        res.status(400).json({ error: 'Please speak or type your question.' });
        return;
      }

      const stationList = stations.stations.map((s) => ({
        id: s.id,
        en: s.name.en,
        mr: s.name.mr,
        hi: s.name.hi,
        aliases: s.aliases ?? [],
        lines: s.lines,
        landmarks: s.landmarks ?? [],
        lifts: s.lifts ?? [],
      }));

      const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';

      const intentResp = await generateTextWithFallback(ai, {
        contents: `A Pune Metro rider asked: "${userQuery}"
Current selected starting station (if any): "${typeof currentStationId === 'string' ? currentStationId : 'none'}"
Detected user location analysis (if already shared): ${locationAnalysis ? JSON.stringify({ primaryStation: locationAnalysis.primaryStation?.name?.[lang], nearest: locationAnalysis.nearestStations?.map((n: Record<string, unknown>) => ({ name: (n.station as Record<string, Record<string, string>>)?.name?.[lang], roadDistanceKm: n.roadDistanceKm, walkMinutes: n.walkMinutes, autoMinutes: n.autoMinutes })), suggestedDestinations: locationAnalysis.destinationOptions?.slice(0, 4).map((d: Record<string, unknown>) => ({ name: (d.station as Record<string, Record<string, string>>)?.name?.[lang], totalMinutes: d.totalMinutes, totalStops: d.totalStops, linesUsed: d.linesUsed })) }) : 'not shared yet'}

Help the user directly inside the app using ONLY the verified Pune Metro station & interchange facts below.
Rules:
- Never invent a station ID, platform number, exit letter, or train time. Say "${ASK_STAFF_TEXT[lang]}" if a platform/exit/lift detail is unverified.
- If they mention Civil Court or District Court on Line 3 / Pink line / Hinjewadi side, use "district-court-line3". If Purple/Aqua side or general Civil Court, use "civil-court".
- Choose intent:
  - "route" if they want to travel from A to B (or to B from their current starting station).
  - "locate" if they ask which metro station is nearest/closest to them, how far it is, or where they can travel from their current location.
  - "map" if they ask to see the metro map, all lines, or interchange diagram.
  - "help" if they ask about tickets, QR codes, gates, cards, or customer care.
  - "emergency" if they report an emergency, injury, fainting, safety threat, or ask for emergency help.
  - "clarify" if they are asking a direct question about a station, landmark, lift, or interchange, or if you need one short clarifying station name.
- Write "reply_text" in warm, clear, concise ${langName} (1-3 short sentences, easy to listen to aloud). When intent is "locate" and location analysis is available, state the closest station, how many minutes walk or by auto, and 2 suggested destinations with stops/minutes.

Verified Stations:
${JSON.stringify(stationList)}

Transfers / Foot Overbridge:
${JSON.stringify(transfers.transfers)}

Civil Court Interchange Overview:
${JSON.stringify(civilCourt)}`,
        config: {
          systemInstruction:
            'You are Pune Metro Saathi Direct Gemini Assistant. Help riders directly by opening routes on the Metro Map, opening the network map, opening ticket help, or answering questions using only verified facts.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: {
                type: Type.STRING,
                description: 'One of: route, locate, map, help, emergency, clarify',
              },
              from_station_id: { type: Type.STRING, nullable: true },
              to_station_id: { type: Type.STRING, nullable: true },
              reply_text: { type: Type.STRING },
            },
            required: ['intent', 'reply_text'],
          },
        },
      });

      const parsed = JSON.parse((intentResp.text ?? '{}').trim()) as {
        intent?: string;
        from_station_id?: string | null;
        to_station_id?: string | null;
        reply_text?: string;
      };

      const validIds = new Set(stations.stations.map((s) => s.id));
      const fromId =
        parsed.from_station_id && validIds.has(parsed.from_station_id)
          ? parsed.from_station_id
          : typeof currentStationId === 'string' && validIds.has(currentStationId)
            ? currentStationId
            : null;
      const toId =
        parsed.to_station_id && validIds.has(parsed.to_station_id)
          ? parsed.to_station_id
          : null;

      let route = null;
      let finalReply = parsed.reply_text || '';
      if (fromId && toId && fromId !== toId) {
        route = computeRoute(stations, transfers, fromId, toId, lang);
        if (route) {
          const lineSummary = route.linesUsed.join(' → ');
          if (lang === 'mr') {
            finalReply = `${route.fromStation.name.mr} ते ${route.toStation.name.mr} मार्ग नकाशावर तयार आहे (${lineSummary}). पहिली पायरी: ${route.steps[0]?.instruction ?? ''}`;
          } else if (lang === 'hi') {
            finalReply = `${route.fromStation.name.hi} से ${route.toStation.name.hi} का मार्ग मैप पर तैयार है (${lineSummary})। पहला कदम: ${route.steps[0]?.instruction ?? ''}`;
          } else {
            finalReply = `Your Metro Map route from ${route.fromStation.name.en} to ${route.toStation.name.en} is ready via ${lineSummary}. First step: ${route.steps[0]?.instruction ?? ''}`;
          }
        }
      }

      res.json({
        transcript: userQuery,
        intent: parsed.intent || 'clarify',
        fromStationId: fromId,
        toStationId: toId,
        route,
        replyText: finalReply,
      });
    } catch (err) {
      console.error('voice-navigate error:', err);
      if (userQuery) {
        const local = resolveLocalVoiceQuery(
          stations,
          transfers,
          userQuery,
          lang,
          typeof currentStationId === 'string' ? currentStationId : null,
          locationAnalysis ?? null
        );
        res.json({ transcript: userQuery, ...local });
        return;
      }
      res.status(502).json({ error: 'Voice assistant could not process that right now.' });
    }
  });

  app.post('/api/emergency-guide', async (req, res) => {
    const lang = normalizeLang(req.body?.lang);
    const { text, stationId, platform } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Describe the situation briefly.' });
      return;
    }

    const { stations, emergency } = loadAllData();
    const ai = getAiClient();
    if (!ai) {
      res.json(
        resolveLocalEmergencyGuide(
          emergency,
          stations,
          text,
          typeof stationId === 'string' ? stationId : 'civil-court',
          typeof platform === 'string' ? platform : '',
          lang
        )
      );
      return;
    }

    try {
      const station = stations.stations.find((s) => s.id === stationId);
      const stationLabel = station ? station.name[lang] : 'Unknown Pune Metro station';
      const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';

      const response = await generateTextWithFallback(ai, {
        contents: `Rider description: "${text.trim()}"
Station: "${stationLabel}"
Platform/Area: "${typeof platform === 'string' && platform.trim() ? platform.trim() : 'Not specified'}"

Choose exactly ONE category ID from: ${emergency.categories.map((c) => c.id).join(', ')}.
Use ONLY the approvedSteps of that chosen category (translate into ${langName} accurately without adding medical advice or new steps).
Write a 3-line operator_script (Station, Platform/Area, Situation) in ${langName}.
Always set first_action to "Call 112 now." translated naturally in ${langName}.

Categories data:
${JSON.stringify(emergency.categories)}`,
        config: {
          systemInstruction:
            'You are the Pune Metro Saathi emergency guide. Never diagnose, never invent phone numbers or medical steps, never tell the rider to wait before calling 112.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              first_action: { type: Type.STRING },
              approved_steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              operator_script: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['category', 'first_action', 'approved_steps', 'operator_script'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        ...parsed,
        disclaimer: emergency.disclaimer[lang],
      });
    } catch (err) {
      console.error('emergency-guide error:', err);
      res.json(
        resolveLocalEmergencyGuide(
          emergency,
          stations,
          text,
          typeof stationId === 'string' ? stationId : 'civil-court',
          typeof platform === 'string' ? platform : '',
          lang
        )
      );
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    if (request.url?.startsWith('/api/live-voice')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs, req) => {
    const ai = getAiClient();
    if (!ai) {
      clientWs.send(JSON.stringify({ error: 'Gemini API key is not configured on the server.' }));
      clientWs.close();
      return;
    }

    const reqUrl = new URL(req.url || '/api/live-voice', 'http://localhost');
    const lang = normalizeLang(reqUrl.searchParams.get('lang'));
    const currentStationId = reqUrl.searchParams.get('stationId') || null;
    const { stations, transfers } = loadAllData();
    const validIds = new Set(stations.stations.map((s) => s.id));
    const langName = lang === 'mr' ? 'Marathi' : lang === 'hi' ? 'Hindi' : 'English';

    const openRouteDecl: FunctionDeclaration = {
      name: 'open_metro_route',
      description:
        'Computes a verified Pune Metro route between two station IDs and displays it on the Metro Map for the rider.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          from_station_id: {
            type: Type.STRING,
            description: 'Verified starting station ID from stations list.',
          },
          to_station_id: {
            type: Type.STRING,
            description: 'Verified destination station ID from stations list.',
          },
        },
        required: ['from_station_id', 'to_station_id'],
      },
    };

    const openMapDecl: FunctionDeclaration = {
      name: 'open_metro_map',
      description: 'Opens the interactive Pune Metro All-Lines visual map screen.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          station_id: { type: Type.STRING, description: 'Optional station ID to highlight.' },
        },
      },
    };

    const openHelpDecl: FunctionDeclaration = {
      name: 'open_ticket_help',
      description: 'Opens Ticket, Gate & Station Help screen when the rider has a ticket or gate issue.',
      parameters: {
        type: Type.OBJECT,
        properties: {},
      },
    };

    const openEmergencyDecl: FunctionDeclaration = {
      name: 'open_emergency',
      description: 'Opens the Emergency Help screen (Call 112 now) when the rider reports an emergency.',
      parameters: {
        type: Type.OBJECT,
        properties: {},
      },
    };

    const compactStations = stations.stations.map((s) => ({
      id: s.id,
      en: s.name.en,
      mr: s.name.mr,
      lines: s.lines,
    }));

    let session: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let clientClosed = false;

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
        if (parsed.text) {
          session.sendRealtimeInput({ text: parsed.text });
        }
      } catch {
        // ignore invalid frames
      }
    });

    clientWs.on('close', () => {
      clientClosed = true;
      try {
        session?.close();
      } catch {
        // ignore
      }
      session = null;
    });

    try {
      session = await ai.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          tools: [
            {
              functionDeclarations: [openRouteDecl, openMapDecl, openHelpDecl, openEmergencyDecl],
            },
          ],
          systemInstruction: `You are Pune Metro Saathi, a calm, respectful live voice helper for Pune Metro riders and senior citizens.
Speak primarily in ${langName} (or follow the rider's spoken language among Marathi, Hindi, or English).
Current starting station ID (if selected): ${currentStationId || 'none'}.
Rules:
- Never invent stations, platforms, exits, or train times. If platform or exit is unverified, tell the rider: "${ASK_STAFF_TEXT[lang]}"
- Use open_metro_route whenever the rider asks for directions between two stations so the Metro Map updates immediately on their screen.
- District Court (Line 3 Pink) ID is "district-court-line3"; Civil Court (Purple/Aqua) ID is "civil-court"; they connect via a ~150 m Foot Overbridge.
- Keep spoken answers brief, reassuring, and clear (2-3 short sentences).

Stations:
${JSON.stringify(compactStations)}`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            for (const call of message.toolCall?.functionCalls ?? []) {
              const args = (call.args ?? {}) as Record<string, string>;
              let resultPayload: Record<string, unknown> = { ok: false };

              if (call.name === 'open_metro_route') {
                const fromId = validIds.has(args.from_station_id)
                  ? args.from_station_id
                  : currentStationId && validIds.has(currentStationId)
                    ? currentStationId
                    : '';
                const toId = validIds.has(args.to_station_id) ? args.to_station_id : '';
                const route =
                  fromId && toId && fromId !== toId
                    ? computeRoute(stations, transfers, fromId, toId, lang)
                    : null;
                if (route) {
                  clientWs.send(JSON.stringify({ action: { type: 'route', route } }));
                  resultPayload = {
                    ok: true,
                    from: route.fromStation.name[lang],
                    to: route.toStation.name[lang],
                    linesUsed: route.linesUsed,
                    steps: route.steps.map((s) => `${s.title}: ${s.instruction}`),
                  };
                } else {
                  resultPayload = { ok: false, message: 'Ask the rider to clarify the start or destination station.' };
                }
              } else if (call.name === 'open_metro_map') {
                clientWs.send(
                  JSON.stringify({ action: { type: 'map', stationId: args.station_id || null } })
                );
                resultPayload = { ok: true };
              } else if (call.name === 'open_ticket_help') {
                clientWs.send(JSON.stringify({ action: { type: 'help' } }));
                resultPayload = { ok: true };
              } else if (call.name === 'open_emergency') {
                clientWs.send(JSON.stringify({ action: { type: 'emergency' } }));
                resultPayload = { ok: true, instruction: 'Tell the rider to call 112 now.' };
              }

              session?.sendToolResponse({
                functionResponses: [
                  {
                    id: call.id,
                    name: call.name,
                    response: resultPayload,
                  },
                ],
              });
            }
          },
          onerror: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ error: 'Live voice session encountered an error.' }));
            }
          },
          onclose: () => {
            session = null;
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      if (clientClosed || clientWs.readyState !== WebSocket.OPEN) {
        try {
          session.close();
        } catch {
          // ignore
        }
        session = null;
        return;
      }

      clientWs.send(JSON.stringify({ ready: true }));
    } catch (err) {
      console.error('live-voice connect error:', err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: 'Could not start Gemini Live voice session.' }));
        clientWs.close();
      }
      return;
    }
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Stop the other server or run with PORT=3001.`
      );
      process.exit(1);
    }
    throw err;
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Pune Metro Saathi running on http://localhost:${PORT}`);
  });
}

startServer();
