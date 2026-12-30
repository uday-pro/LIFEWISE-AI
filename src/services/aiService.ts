import { supabase } from '../lib/supabase';
import type { LanguageCode } from '../types';

export type AITask =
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

export type DiagnosticCode =
  | 'MISSING_GEMINI_API_KEY'
  | 'INVALID_GEMINI_API_KEY'
  | 'GEMINI_RATE_LIMIT'
  | 'GEMINI_UNAVAILABLE'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_EMPTY_RESPONSE'
  | 'GEMINI_UPSTREAM_ERROR'
  | 'AUTH_REQUIRED'
  | 'NEWS_CONFIG_MISSING'
  | 'NEWS_PROVIDER_ERROR'
  | 'NO_FRESH_ARTICLES'
  | 'NETWORK_ERROR'
  | 'OK';

export interface AIRequest {
  task: AITask;
  prompt: string;
  language?: LanguageCode;
  systemInstruction?: string;
  imageBase64?: string;
  imageMimeType?: string;
  context?: string;
}

export interface AIResponse {
  ok: boolean;
  text?: string;
  model?: string;
  configured: boolean;
  error?: string;
  code?: DiagnosticCode;
}

const aiEndpoint = (import.meta.env.VITE_AI_ENDPOINT as string | undefined)?.trim() || '';
const newsEndpoint = (import.meta.env.VITE_NEWS_ENDPOINT as string | undefined)?.trim() || '';

export const isAIConfigured = Boolean(aiEndpoint);
export const isNewsConfigured = Boolean(newsEndpoint);

async function getAuthHeaders(includeJson = false): Promise<{
  headers: Record<string, string>;
  hasSession: boolean;
}> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  const pubKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (pubKey) headers.apikey = pubKey;

  let hasSession = false;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
      hasSession = true;
    }
  }
  return { headers, hasSession };
}

function friendlyAIError(status: number, code?: string, serverMsg?: string): string {
  if (status === 401 || code === 'AUTH_REQUIRED') {
    return 'Please sign in using the Profile / Sign In button in the top navigation bar to use AI features.';
  }
  if (code === 'MISSING_GEMINI_API_KEY') {
    return 'Gemini secret (GEMINI_API_KEY) is missing in Supabase Edge Function settings for project "lifewise ai".';
  }
  if (code === 'INVALID_GEMINI_API_KEY') {
    return 'Gemini rejected the configured API key. Please verify GEMINI_API_KEY in Supabase Secrets.';
  }
  if (code === 'GEMINI_RATE_LIMIT' || status === 429) {
    return 'Gemini quota or rate limit reached. Please wait a moment and try again.';
  }
  if (code === 'GEMINI_UNAVAILABLE' || status === 503) {
    return 'Gemini service is temporarily experiencing high demand. Please retry in a few seconds.';
  }
  if (code === 'GEMINI_TIMEOUT' || status === 504) {
    return 'The AI request timed out. Please try again.';
  }
  return serverMsg || `AI service returned an error (HTTP ${status}).`;
}

export async function callLifewiseAI(payload: AIRequest): Promise<AIResponse> {
  if (!aiEndpoint) {
    return {
      ok: false,
      configured: false,
      code: 'MISSING_GEMINI_API_KEY',
      error:
        'AI Edge Function URL is not configured in .env (VITE_AI_ENDPOINT).',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);

  try {
    const { headers } = await getAuthHeaders(true);

    const res = await fetch(aiEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      model?: string;
      error?: string;
      code?: DiagnosticCode;
    };

    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        code: res.status === 401 ? 'AUTH_REQUIRED' : data.code || 'GEMINI_UPSTREAM_ERROR',
        error: friendlyAIError(res.status, data.code, data.error),
      };
    }

    return {
      ok: true,
      configured: true,
      code: 'OK',
      text: data.text || '',
      model: data.model,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      configured: true,
      code: isAbort ? 'GEMINI_TIMEOUT' : 'NETWORK_ERROR',
      error: isAbort
        ? 'The AI request timed out. Please try again.'
        : 'Network error while reaching the LIFEWISE AI service. Check your connection and retry.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export interface NewsArticle {
  title: string;
  summary: string;
  url: string;
  image: string | null;
  publishedAt: string;
  source: string;
  category?: string;
}

export interface LiveNewsResult {
  ok: boolean;
  configured: boolean;
  articles: NewsArticle[];
  fetchedAt?: string;
  maxAgeHours?: number;
  cached?: boolean;
  providersUsed?: string[];
  code?: DiagnosticCode;
  error?: string;
}

export async function fetchLiveNews(
  category: string,
  lang: LanguageCode,
  options?: { query?: string; maxAgeHours?: 6 | 24; refresh?: boolean }
): Promise<LiveNewsResult> {
  if (!newsEndpoint) {
    return {
      ok: false,
      configured: false,
      articles: [],
      code: 'NEWS_CONFIG_MISSING',
      error: 'Live news endpoint (VITE_NEWS_ENDPOINT) is not configured in .env.',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16000);

  try {
    const params = new URLSearchParams({ category, lang });
    if (options?.query?.trim()) params.set('q', options.query.trim());
    if (options?.maxAgeHours) params.set('maxAgeHours', String(options.maxAgeHours));
    if (options?.refresh) params.set('refresh', '1');

    const { headers } = await getAuthHeaders(false);

    const res = await fetch(`${newsEndpoint}?${params.toString()}`, {
      headers,
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      articles?: NewsArticle[];
      fetchedAt?: string;
      maxAgeHours?: number;
      cached?: boolean;
      providersUsed?: string[];
      code?: DiagnosticCode;
      error?: string;
      message?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        articles: [],
        code: data.code || 'NEWS_PROVIDER_ERROR',
        error: data.error || `News provider returned HTTP ${res.status}.`,
      };
    }

    return {
      ok: true,
      configured: true,
      articles: Array.isArray(data.articles) ? data.articles : [],
      fetchedAt: data.fetchedAt,
      maxAgeHours: data.maxAgeHours,
      cached: data.cached,
      providersUsed: data.providersUsed,
      code: data.code || (data.articles?.length ? 'OK' : 'NO_FRESH_ARTICLES'),
      error: data.message,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      configured: true,
      articles: [],
      code: isAbort ? 'NETWORK_ERROR' : 'NEWS_PROVIDER_ERROR',
      error: isAbort
        ? 'News request timed out. Please refresh to try again.'
        : 'Unable to reach the Live News service right now. Check your internet connection.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      resolve({
        base64,
        mimeType: file.type || 'image/jpeg',
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}
