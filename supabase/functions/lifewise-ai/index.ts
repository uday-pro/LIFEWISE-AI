// ============================================================================
// LIFEWISE AI — Standardized Gemini Interactions API Edge Function (Deno)
// Project: lifewise ai (gbmfwczapyzwrjoamtkc)
// Endpoint: POST https://generativelanguage.googleapis.com/v1beta/interactions
// Model: gemini-3.5-flash-lite
// Secret: GEMINI_API_KEY (read strictly server-side via Deno.env.get)
// ============================================================================

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MODEL = 'gemini-3.5-flash-lite';
const INTERACTIONS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const REQUEST_TIMEOUT_MS = 25000;

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
]);

const DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'text/csv',
]);

interface AIRequestPayload {
  task?:
    | 'chat'
    | 'scan'
    | 'translate'
    | 'document'
    | 'scam-check'
    | 'cooking'
    | 'plant-id'
    | 'travel'
    | 'learn'
    | 'news-summary';
  prompt: string;
  systemInstruction?: string;
  language?: string;
  imageBase64?: string;
  imageMimeType?: string;
  context?: string;
}

type InputBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mime_type: string }
  | { type: 'document'; data: string; mime_type: string };

interface InteractionStep {
  type?: string;
  content?: Array<{ type?: string; text?: string }>;
}

interface InteractionResponse {
  id?: string;
  status?: string;
  steps?: InteractionStep[];
  error?: { message?: string; code?: string | number };
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function extractModelOutputText(data: InteractionResponse | null): string {
  if (!data || !Array.isArray(data.steps)) return '';
  const chunks: string[] = [];
  for (const step of data.steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && typeof block.text === 'string') {
          chunks.push(block.text);
        }
      }
    }
  }
  return chunks.join('\n').trim();
}

async function callInteractionsWithRetry(
  apiKey: string,
  payload: Record<string, unknown>,
  maxRetries = 1
): Promise<{ ok: boolean; status: number; data: InteractionResponse | null; timedOut: boolean }> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(INTERACTIONS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as InteractionResponse | null;
      clearTimeout(timer);

      // Retry once on transient overload / 5xx spikes
      if (!res.ok && (res.status === 503 || res.status === 500 || res.status === 502) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }

      return { ok: res.ok, status: res.status, data, timedOut: false };
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (!isAbort && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      return { ok: false, status: isAbort ? 504 : 502, data: null, timedOut: isAbort };
    }
  }

  return { ok: false, status: 502, data: null, timedOut: false };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  // Standardized secret name across ALL Gemini functions
  const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!apiKey) {
    console.warn('[lifewise-ai] Missing secret: GEMINI_API_KEY');
    return jsonResponse(
      {
        error:
          'Missing Gemini API secret in Supabase Edge Function settings (project: lifewise ai / gbmfwczapyzwrjoamtkc). Add secret named GEMINI_API_KEY.',
        code: 'MISSING_GEMINI_API_KEY',
      },
      503
    );
  }

  let body: AIRequestPayload;
  try {
    body = (await req.json()) as AIRequestPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }, 400);
  }

  const promptText = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!promptText) {
    return jsonResponse({ error: 'A non-empty prompt is required.', code: 'EMPTY_PROMPT' }, 400);
  }

  const inputBlocks: InputBlock[] = [];

  if (typeof body.context === 'string' && body.context.trim()) {
    inputBlocks.push({
      type: 'text',
      text: `Context:\n${body.context.slice(0, 12000)}`,
    });
  }

  inputBlocks.push({
    type: 'text',
    text: promptText.slice(0, 6000),
  });

  if (body.imageBase64 && body.imageMimeType) {
    const mime = body.imageMimeType.toLowerCase();
    if (IMAGE_MIME_TYPES.has(mime)) {
      inputBlocks.push({
        type: 'image',
        data: body.imageBase64,
        mime_type: mime,
      });
    } else if (DOCUMENT_MIME_TYPES.has(mime)) {
      inputBlocks.push({
        type: 'document',
        data: body.imageBase64,
        mime_type: mime,
      });
    } else {
      return jsonResponse(
        {
          error: `Unsupported attachment MIME type: ${body.imageMimeType}. Supported: JPEG, PNG, WebP, HEIC, GIF, PDF, CSV.`,
          code: 'UNSUPPORTED_ATTACHMENT',
        },
        400
      );
    }
  }

  const langCode = body.language === 'te' ? 'te' : body.language === 'hi' ? 'hi' : 'en';
  const languageName = langCode === 'te' ? 'Telugu' : langCode === 'hi' ? 'Hindi' : 'English';

  // Enforce selected global output language EVEN when the caller provides a custom systemInstruction.
  // (Translate task manages its own explicit source→target instruction in the prompt.)
  const mandatoryLanguageRule =
    body.task === 'translate'
      ? ''
      : langCode === 'te'
      ? '\n\nMANDATORY OUTPUT LANGUAGE: Telugu (te). Write ALL human-readable content, headings, titles, descriptions, ingredient names, measurements/units, preparation steps, cooking instructions, tips, substitutions, nutrition notes, and explanations ENTIRELY in natural everyday Telugu using Telugu script (తెలుగు). Do NOT switch to English. If JSON is requested, keep JSON keys in English exactly as specified, but write EVERY string value in Telugu script.'
      : langCode === 'hi'
      ? '\n\nMANDATORY OUTPUT LANGUAGE: Hindi (hi). Write ALL human-readable content, headings, titles, descriptions, ingredient names, measurements/units, preparation steps, cooking instructions, tips, substitutions, nutrition notes, and explanations ENTIRELY in natural everyday Hindi using Devanagari script (हिन्दी). Do NOT switch to English. If JSON is requested, keep JSON keys in English exactly as specified, but write EVERY string value in Devanagari script.'
      : '\n\nMANDATORY OUTPUT LANGUAGE: English (en). Write all human-readable content in clear, natural English.';

  const baseInstruction =
    typeof body.systemInstruction === 'string' && body.systemInstruction.trim()
      ? body.systemInstruction.trim()
      : `You are LIFEWISE AI, a helpful, clear, safety-conscious everyday life assistant. Respond in ${languageName}. Never fabricate live news, claim medical diagnoses, or guarantee a message/URL is 100% safe.`;

  const systemInstruction = `${baseInstruction}${mandatoryLanguageRule}`;

  const requestBody = {
    model: MODEL,
    system_instruction: systemInstruction,
    input: inputBlocks,
    generation_config: {
      temperature: body.task === 'news-summary' ? 0.3 : body.task === 'cooking' ? 0.55 : 0.7,
      max_output_tokens: body.task === 'cooking' ? 3072 : 2048,
    },
  };

  const result = await callInteractionsWithRetry(apiKey, requestBody, 1);

  if (result.timedOut) {
    console.error('[lifewise-ai] Gemini Interactions API request timed out.');
    return jsonResponse(
      {
        error: 'The AI service timed out. Please try again in a moment.',
        code: 'GEMINI_TIMEOUT',
      },
      504
    );
  }

  if (!result.ok) {
    const upstreamMsg = result.data?.error?.message || `HTTP ${result.status}`;
    console.error(`[lifewise-ai] Interactions API error (${result.status}): ${upstreamMsg.slice(0, 220)}`);

    if (result.status === 401 || result.status === 403 || /api key/i.test(upstreamMsg)) {
      return jsonResponse(
        {
          error: 'Gemini rejected the configured API key. Verify that GEMINI_API_KEY in Supabase Secrets is valid and active.',
          code: 'INVALID_GEMINI_API_KEY',
        },
        502
      );
    }
    if (result.status === 429 || /quota|rate limit/i.test(upstreamMsg)) {
      return jsonResponse(
        {
          error: 'Gemini rate limit or quota exceeded. Please wait a moment and try again.',
          code: 'GEMINI_RATE_LIMIT',
        },
        429
      );
    }
    if (result.status === 503 || /high demand|unavailable|overloaded/i.test(upstreamMsg)) {
      return jsonResponse(
        {
          error: 'Gemini service is temporarily experiencing high demand. Please retry shortly.',
          code: 'GEMINI_UNAVAILABLE',
        },
        503
      );
    }

    return jsonResponse(
      {
        error: `Gemini API error (${result.status}): ${upstreamMsg.slice(0, 200)}`,
        code: 'GEMINI_UPSTREAM_ERROR',
      },
      result.status >= 400 && result.status < 600 ? result.status : 502
    );
  }

  const reply = extractModelOutputText(result.data);
  if (!reply) {
    console.warn('[lifewise-ai] Empty model_output returned from Interactions API.');
    return jsonResponse(
      {
        error: 'Gemini returned an empty response. Please rephrase your request and try again.',
        code: 'GEMINI_EMPTY_RESPONSE',
      },
      422
    );
  }

  return jsonResponse(
    {
      text: reply,
      model: MODEL,
      interactionId: result.data?.id || null,
      api: 'interactions-v1beta',
    },
    200
  );
});
