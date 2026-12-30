// ============================================================================
// LIFEWISE AI — Real-Time Verified News Edge Function (Deno)
// Project: lifewise ai (gbmfwczapyzwrjoamtkc)
// Fetches ONLY genuinely published news from real RSS feeds (Google News RSS,
// BBC, TechCrunch, The Hindu, NASA/Science, etc.) and optional GNews API when
// GNEWS_API_KEY is configured. ZERO AI-invented headlines, ZERO fake URLs.
// Strict freshness filtering: 24h default, 6h Breaking News.
// ============================================================================

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

const FETCH_TIMEOUT_MS = 10000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute cache, freshness always rechecked on read

export interface NewsArticle {
  title: string;
  summary: string;
  url: string;
  image: string | null;
  publishedAt: string;
  source: string;
  category: string;
}

interface CacheEntry {
  fetchedAt: number;
  articles: NewsArticle[];
  providersUsed: string[];
}

const feedCache = new Map<string, CacheEntry>();

const CATEGORY_FEED_QUERIES: Record<string, { label: string; googleQuery: string; extraRss?: string[] }> = {
  breaking: {
    label: 'Breaking',
    googleQuery: 'breaking news',
    extraRss: [
      'https://feeds.bbci.co.uk/news/rss.xml',
      'https://www.thehindu.com/news/national/feeder/default.rss',
    ],
  },
  technology: {
    label: 'Technology',
    googleQuery: 'technology news',
    extraRss: [
      'https://techcrunch.com/feed/',
      'https://feeds.bbci.co.uk/news/technology/rss.xml',
    ],
  },
  ai: {
    label: 'AI',
    googleQuery: '"artificial intelligence" OR "OpenAI" OR "Google Gemini" OR "AI model"',
    extraRss: [
      'https://techcrunch.com/category/artificial-intelligence/feed/',
      'https://feeds.bbci.co.uk/news/technology/rss.xml',
    ],
  },
  india: {
    label: 'India',
    googleQuery: 'India news',
    extraRss: [
      'https://www.thehindu.com/news/national/feeder/default.rss',
      'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml',
    ],
  },
  world: {
    label: 'World',
    googleQuery: 'world news',
    extraRss: ['https://feeds.bbci.co.uk/news/world/rss.xml'],
  },
  business: {
    label: 'Business',
    googleQuery: 'business finance economy',
    extraRss: ['https://feeds.bbci.co.uk/news/business/rss.xml'],
  },
  science: {
    label: 'Science',
    googleQuery: 'science space research',
    extraRss: ['https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
  },
  sports: {
    label: 'Sports',
    googleQuery: 'sports cricket football',
    extraRss: [
      'https://feeds.bbci.co.uk/sport/rss.xml',
      'https://www.thehindu.com/sport/feeder/default.rss',
    ],
  },
  entertainment: {
    label: 'Entertainment',
    googleQuery: 'entertainment cinema music',
    extraRss: ['https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'],
  },
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripHtml(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function canonicalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    // Strip common tracking parameters while preserving real article identity
    const stripParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'];
    for (const p of stripParams) u.searchParams.delete(p);
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

function normalizeHeadline(title: string): string {
  return title
    .toLowerCase()
    .replace(/\s+-\s+[^-]+$/, '') // drop trailing " - Publisher" suffix
    .replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f]+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function extractImageFromItem(block: string, rawDescription: string): string | null {
  const media =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\/[^"']+["']/i)?.[1] ||
    rawDescription.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];

  if (!media) return null;
  const cleaned = decodeHtmlEntities(media).trim();
  return /^https?:\/\//i.test(cleaned) ? cleaned : null;
}

function parseRssFeed(xml: string, fallbackPublisher: string, categoryLabel: string): NewsArticle[] {
  const items: NewsArticle[] = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches) {
    const rawTitle = extractTag(rawItem, 'title');
    const rawLink = extractTag(rawItem, 'link');
    const rawPubDate = extractTag(rawItem, 'pubDate') || extractTag(rawItem, 'dc:date');
    const rawDesc = extractTag(rawItem, 'description');
    const sourceMatch = rawItem.match(/<source(?:\s[^>]*)?>([\s\S]*?)<\/source>/i);

    const parsedDate = rawPubDate ? Date.parse(stripHtml(rawPubDate)) : NaN;
    if (!Number.isFinite(parsedDate)) continue; // Reject missing/invalid timestamp

    const url = canonicalizeUrl(stripHtml(rawLink));
    if (!url) continue;

    let title = stripHtml(rawTitle);
    let source = sourceMatch ? stripHtml(sourceMatch[1]) : fallbackPublisher;

    // Google News titles often end with " - Publisher Name"
    if (title.includes(' - ') && source && title.endsWith(` - ${source}`)) {
      title = title.slice(0, -(` - ${source}`).length).trim();
    }

    if (!title) continue;

    let summary = stripHtml(rawDesc);
    // Avoid repeating title as summary in Google News RSS snippets
    if (summary && normalizeHeadline(summary) === normalizeHeadline(title)) {
      summary = '';
    }
    if (summary.length > 320) {
      summary = `${summary.slice(0, 317).trim()}...`;
    }

    items.push({
      title,
      summary,
      url,
      image: extractImageFromItem(rawItem, rawDesc),
      publishedAt: new Date(parsedDate).toISOString(),
      source: source || fallbackPublisher,
      category: categoryLabel,
    });
  }

  return items;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': 'LIFEWISE-AI-NewsReader/1.0 (+https://lifewise.ai)',
        Accept: 'application/rss+xml, application/xml, text/xml, application/json;q=0.9',
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildGoogleNewsRssUrl(query: string, lang: string, maxAgeHours: number): string {
  const whenClause = maxAgeHours <= 6 ? 'when:6h' : 'when:1d';
  const fullQ = `${query} ${whenClause}`;
  const hl = lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  const gl = 'IN';
  const ceid = lang === 'te' ? 'IN:te' : lang === 'hi' ? 'IN:hi' : 'IN:en';
  return `https://news.google.com/rss/search?q=${encodeURIComponent(fullQ)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
}

function filterAndDedupe(articles: NewsArticle[], maxAgeHours: number, limit = 24): NewsArticle[] {
  const now = Date.now();
  const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
  const maxFutureMs = 15 * 60 * 1000; // allow minor clock skew

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();

  return articles
    .filter((a) => {
      const ts = Date.parse(a.publishedAt);
      if (!Number.isFinite(ts)) return false;
      const age = now - ts;
      return age <= maxAgeMs && age >= -maxFutureMs;
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter((a) => {
      const cu = canonicalizeUrl(a.url);
      const nh = normalizeHeadline(a.title);
      if (!cu || !nh) return false;
      if (seenUrls.has(cu) || seenTitles.has(nh)) return false;
      seenUrls.add(cu);
      seenTitles.add(nh);
      return true;
    })
    .slice(0, limit);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed. Use GET.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const url = new URL(req.url);
  const rawCategory = (url.searchParams.get('category') || 'technology').toLowerCase().trim();
  const catKey = CATEGORY_FEED_QUERIES[rawCategory] ? rawCategory : 'technology';
  const catConfig = CATEGORY_FEED_QUERIES[catKey];
  const lang = ['en', 'te', 'hi'].includes(url.searchParams.get('lang') || '')
    ? String(url.searchParams.get('lang'))
    : 'en';
  const query = (url.searchParams.get('q') || '').trim();
  const refresh = url.searchParams.get('refresh') === '1';

  // Breaking news strictly enforces 6h; default enforces 24h
  const requestedHours = Number(url.searchParams.get('maxAgeHours'));
  const maxAgeHours =
    catKey === 'breaking'
      ? 6
      : requestedHours === 6 || requestedHours === 24
      ? requestedHours
      : 24;

  const cacheKey = `${catKey}:${lang}:${maxAgeHours}:${query.toLowerCase()}`;
  const cached = feedCache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    // Always recheck freshness before serving cached articles!
    const freshCached = filterAndDedupe(cached.articles, maxAgeHours);
    return jsonResponse(
      {
        articles: freshCached,
        fetchedAt: new Date(cached.fetchedAt).toISOString(),
        maxAgeHours,
        cached: true,
        providersUsed: cached.providersUsed,
        code: freshCached.length === 0 ? 'NO_FRESH_ARTICLES' : 'OK',
      },
      200
    );
  }

  const searchQuery = query || catConfig.googleQuery;
  const feedJobs: Array<{ name: string; promise: Promise<NewsArticle[]> }> = [];

  // 1. Primary zero-key real publisher RSS aggregator (Google News RSS)
  const gNewsRssUrl = buildGoogleNewsRssUrl(searchQuery, lang, maxAgeHours);
  feedJobs.push({
    name: 'Google News RSS',
    promise: fetchWithTimeout(gNewsRssUrl).then(async (res) => {
      if (!res.ok) throw new Error(`Google News RSS HTTP ${res.status}`);
      const xml = await res.text();
      return parseRssFeed(xml, 'News Source', catConfig.label);
    }),
  });

  // 2. Direct publisher RSS feeds when not searching a custom keyword (English)
  if (catConfig.extraRss?.length) {
    for (const rssUrl of catConfig.extraRss) {
      const pubName = rssUrl.includes('bbci.co.uk')
        ? 'BBC News'
        : rssUrl.includes('techcrunch.com')
        ? 'TechCrunch'
        : rssUrl.includes('thehindu.com')
        ? 'The Hindu'
        : 'Publisher RSS';

      feedJobs.push({
        name: pubName,
        promise: fetchWithTimeout(rssUrl).then(async (res) => {
          if (!res.ok) throw new Error(`${pubName} HTTP ${res.status}`);
          const xml = await res.text();
          const parsed = parseRssFeed(xml, pubName, catConfig.label);
          if (!query) return parsed;
          const qLower = query.toLowerCase();
          return parsed.filter(
            (a) =>
              a.title.toLowerCase().includes(qLower) ||
              a.summary.toLowerCase().includes(qLower) ||
              a.source.toLowerCase().includes(qLower)
          );
        }),
      });
    }
  }

  // 3. Optional GNews API supplement if secret GNEWS_API_KEY is configured
  const gnewsApiKey = Deno.env.get('GNEWS_API_KEY')?.trim();
  if (gnewsApiKey) {
    const gnewsCatMap: Record<string, string> = {
      breaking: 'breaking-news',
      technology: 'technology',
      ai: 'technology',
      india: 'nation',
      world: 'world',
      business: 'business',
      science: 'science',
      sports: 'sports',
      entertainment: 'entertainment',
    };
    const fromIso = new Date(Date.now() - maxAgeHours * 3600 * 1000).toISOString();
    const gnewsUrl = query
      ? `https://gnews.io/api/v4/search?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(
          lang
        )}&from=${encodeURIComponent(fromIso)}&max=10&apikey=${gnewsApiKey}`
      : `https://gnews.io/api/v4/top-headlines?category=${encodeURIComponent(
          gnewsCatMap[catKey] || 'general'
        )}&lang=${encodeURIComponent(lang)}&from=${encodeURIComponent(fromIso)}&max=10&apikey=${gnewsApiKey}`;

    feedJobs.push({
      name: 'GNews API',
      promise: fetchWithTimeout(gnewsUrl).then(async (res) => {
        if (!res.ok) throw new Error(`GNews API HTTP ${res.status}`);
        const data = (await res.json()) as {
          articles?: Array<{
            title?: string;
            description?: string;
            url?: string;
            image?: string;
            publishedAt?: string;
            source?: { name?: string };
          }>;
        };
        return (data.articles || [])
          .filter((a) => a.title && a.url && a.publishedAt)
          .map((a) => ({
            title: String(a.title),
            summary: String(a.description || ''),
            url: canonicalizeUrl(String(a.url)),
            image: a.image && /^https?:\/\//i.test(a.image) ? a.image : null,
            publishedAt: String(a.publishedAt),
            source: a.source?.name || 'GNews',
            category: catConfig.label,
          }))
          .filter((a) => Boolean(a.url));
      }),
    });
  }

  const settled = await Promise.allSettled(feedJobs.map((j) => j.promise));
  const combined: NewsArticle[] = [];
  const providersUsed: string[] = [];
  let failureCount = 0;

  settled.forEach((outcome, idx) => {
    const providerName = feedJobs[idx].name;
    if (outcome.status === 'fulfilled') {
      if (outcome.value.length > 0) {
        providersUsed.push(providerName);
        combined.push(...outcome.value);
      }
    } else {
      failureCount++;
      console.warn(`[lifewise-news] Provider failed (${providerName}):`, String(outcome.reason).slice(0, 160));
    }
  });

  if (providersUsed.length === 0 && failureCount === feedJobs.length) {
    return jsonResponse(
      {
        articles: [],
        error: 'All news providers are temporarily unreachable. Please try refreshing in a moment.',
        code: 'NEWS_PROVIDER_ERROR',
        maxAgeHours,
      },
      502
    );
  }

  const freshArticles = filterAndDedupe(combined, maxAgeHours, 24);
  const now = Date.now();
  feedCache.set(cacheKey, {
    fetchedAt: now,
    articles: freshArticles,
    providersUsed,
  });

  return jsonResponse(
    {
      articles: freshArticles,
      fetchedAt: new Date(now).toISOString(),
      maxAgeHours,
      cached: false,
      providersUsed,
      code: freshArticles.length === 0 ? 'NO_FRESH_ARTICLES' : 'OK',
      message:
        freshArticles.length === 0
          ? `No recent articles available within the last ${maxAgeHours} hours.`
          : undefined,
    },
    200
  );
});
