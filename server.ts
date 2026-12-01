import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface AnalyzeRequestBody {
  imageBase64?: string;
  mimeType?: string;
  mediaCategory?: string;
  disasterType?: string;
  filename?: string;
}

function isKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

interface ClassifiedError {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
}

function classifyGeminiError(err: unknown, fallbackMessage: string): ClassifiedError {
  const rawMessage = err instanceof Error ? err.message : fallbackMessage;
  const lower = rawMessage.toLowerCase();
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    statusProp === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('service is currently unavailable')
  ) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message:
        'Gemini AI service is temporarily unavailable (503) due to high load. Please retry in a few seconds or switch to the Simulated Dataset fallback.',
      retryable: true,
    };
  }

  if (statusProp === 504 || lower.includes('504') || lower.includes('deadline_exceeded') || lower.includes('timeout')) {
    return {
      status: 504,
      code: 'GATEWAY_TIMEOUT',
      message: 'Gemini AI request timed out. Please retry the analysis.',
      retryable: true,
    };
  }

  if (statusProp === 429 || lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'Gemini AI rate limit or quota reached (429). Please wait briefly and retry, or use the Simulated Dataset fallback.',
      retryable: true,
    };
  }

  if (statusProp === 403 || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Gemini API permission denied (403). Please verify your API key in Settings > Secrets.',
      retryable: false,
    };
  }

  if (statusProp === 400 || lower.includes('api_key_invalid') || lower.includes('invalid argument')) {
    return {
      status: 400,
      code: 'BAD_REQUEST',
      message: `Gemini API rejected the request: ${rawMessage}`,
      retryable: false,
    };
  }

  return {
    status: 500,
    code: 'GEMINI_ANALYSIS_ERROR',
    message: rawMessage || fallbackMessage,
    retryable: true,
  };
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const classified = classifyGeminiError(err, 'Gemini request failed');
      const isTransient = classified.status === 503 || classified.status === 504;
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      const delayMs = 650 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiAvailable: isKeyConfigured(),
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const body = (req.body || {}) as AnalyzeRequestBody;
    const { imageBase64, mimeType, mediaCategory, disasterType, filename } = body;

    if (!imageBase64 || !mimeType) {
      res.status(400).json({
        error: 'Missing imageBase64 or mimeType in request payload.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (!isKeyConfigured()) {
      res.status(503).json({
        error:
          'Gemini API key is not configured in server environment secrets. Switch to Simulated Dataset mode or configure GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const prompt = `You are DisasterGuard AI, a geospatial disaster intelligence and emergency assessment engine.
Analyze this ${mediaCategory || 'aerial'} imagery (source: ${filename || 'uploaded media'}) for ${disasterType || 'Flood Disaster'} impact.

Identify visible objects and zones across these exact categories:
- "person": people visible on rooftops, roads, boats, or perimeter
- "building": intact or standing structures/buildings
- "damaged_structure": visibly damaged roofs, collapsed spans, washed-out bridges, or flooded structures
- "vehicle": stranded cars, trucks, boats, or emergency vehicles
- "flood_region": inundated streets, river overflow zones, or submerged lots

For each detection, provide normalized bounding box coordinates (x, y, width, height as 0 to 100 percentages of image width and height, where x and y are the top-left corner). Return 6 to 14 high-signal detections visible in the image.
Also synthesize 2 to 4 prioritized affected sectors with riskLevel ("Low", "Medium", "High", or "Critical") and clear human-readable explanations, plus 3 concrete emergency response action recommendations.`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: 'Concise 2-sentence operational situation summary.',
                },
                priorityLevel: {
                  type: Type.STRING,
                  description: 'One of Low, Medium, High, Critical',
                },
                affectedAreaSqKm: {
                  type: Type.NUMBER,
                  description: 'Estimated inundated or affected area in square kilometers.',
                },
                floodDepthEstimateMeters: {
                  type: Type.NUMBER,
                  description: 'Estimated peak floodwater depth in meters (0 if non-flood).',
                },
                detections: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      category: {
                        type: Type.STRING,
                        description:
                          'Must be one of: person, building, damaged_structure, vehicle, flood_region',
                      },
                      label: { type: Type.STRING },
                      confidence: { type: Type.NUMBER },
                      severity: {
                        type: Type.STRING,
                        description: 'One of Low, Medium, High, Critical',
                      },
                      bbox: {
                        type: Type.OBJECT,
                        properties: {
                          x: { type: Type.NUMBER },
                          y: { type: Type.NUMBER },
                          width: { type: Type.NUMBER },
                          height: { type: Type.NUMBER },
                        },
                        required: ['x', 'y', 'width', 'height'],
                      },
                      notes: { type: Type.STRING },
                    },
                    required: ['id', 'category', 'label', 'confidence', 'severity', 'bbox', 'notes'],
                  },
                },
                damageAssessments: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      sectorName: { type: Type.STRING },
                      riskLevel: { type: Type.STRING },
                      estimatedAffectedPop: { type: Type.INTEGER },
                      damagedStructuresCount: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                      recommendedAction: { type: Type.STRING },
                    },
                    required: [
                      'sectorName',
                      'riskLevel',
                      'estimatedAffectedPop',
                      'damagedStructuresCount',
                      'explanation',
                      'recommendedAction',
                    ],
                  },
                },
                recommendedActions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      priority: { type: Type.STRING },
                      actionTitle: { type: Type.STRING },
                      targetZone: { type: Type.STRING },
                      resourceRequired: { type: Type.STRING },
                      rationale: { type: Type.STRING },
                    },
                    required: [
                      'priority',
                      'actionTitle',
                      'targetZone',
                      'resourceRequired',
                      'rationale',
                    ],
                  },
                },
              },
              required: [
                'summary',
                'priorityLevel',
                'affectedAreaSqKm',
                'floodDepthEstimateMeters',
                'detections',
                'damageAssessments',
                'recommendedActions',
              ],
            },
          },
        })
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      res.json({
        analysisSource: 'live_ai',
        model: 'gemini-4-hydrogen',
        analyzedAt: new Date().toISOString(),
        result: parsed,
      });
    } catch (err: unknown) {
      const classified = classifyGeminiError(err, 'Gemini analysis request failed.');
      res.status(classified.status).json({
        error: classified.message,
        code: classified.code,
        retryable: classified.retryable,
        status: classified.status,
      });
    }
  });

  app.post('/api/recommendations', async (req, res) => {
    const body = (req.body || {}) as {
      disasterType?: string;
      summaryContext?: string;
      affectedAreaSqKm?: number;
      peopleDetected?: number;
      damagedBuildings?: number;
    };

    if (!isKeyConfigured()) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Use Simulated Agentic Recommendations or add GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `You are the Agentic Emergency Response Coordinator inside DisasterGuard AI.
Current situation:
- Disaster Type: ${body.disasterType || 'Flood Disaster'}
- Affected Area: ${body.affectedAreaSqKm ?? 18.4} sq km
- People Detected: ${body.peopleDetected ?? 318}
- Damaged Buildings: ${body.damagedBuildings ?? 142}
- Context: ${body.summaryContext || 'Severe river basin flood with severed East Corridor Bridge, rooftop evacuees at Civic Center, and flooded Oakridge residential blocks.'}

Generate 5 structured, actionable recommendations covering ALL five categories:
1. "High-Priority Rescue Location"
2. "Nearby Hospital & Shelter"
3. "Accessible Road Corridor"
4. "Resource Deployment Priority"
5. "Further Assessment Needed"

Each item must include clear reasoning so human emergency operators can review and approve/hold/dismiss before execution.`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  title: { type: Type.STRING },
                  targetLocation: { type: Type.STRING },
                  coordinates: { type: Type.STRING },
                  urgency: { type: Type.STRING },
                  recommendedResource: { type: Type.STRING },
                  reasoning: { type: Type.STRING },
                },
                required: [
                  'category',
                  'title',
                  'targetLocation',
                  'coordinates',
                  'urgency',
                  'recommendedResource',
                  'reasoning',
                ],
              },
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({
        source: 'live_ai',
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        recommendations: Array.isArray(parsed) ? parsed : [],
      });
    } catch (err: unknown) {
      const classified = classifyGeminiError(err, 'Failed to generate AI recommendations.');
      res.status(classified.status).json({
        error: classified.message,
        code: classified.code,
        retryable: classified.retryable,
        status: classified.status,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DisasterGuard AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
