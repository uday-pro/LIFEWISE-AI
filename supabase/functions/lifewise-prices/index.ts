// ============================================================================
// LIFEWISE AI — Smart Price Finder Edge Function (Deno)
// Project: lifewise ai (gbmfwczapyzwrjoamtkc)
//
// Uses ONLY authorized server-side shopping data providers (NO scraping,
// NO invented prices, NO fake stores, NO fake images):
//   1. SERPAPI_API_KEY -> SerpAPI Google Shopping (gl=in / selected country)
//   2. SERPER_API_KEY  -> Serper.dev Shopping API (gl=in / selected country)
//
// If neither secret is configured in Supabase Edge Function settings,
// returns an honest NOT_CONFIGURED status listing supported retailers as
// awaiting authorized API access rather than fabricating listings.
// ============================================================================

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const FETCH_TIMEOUT_MS = 12000;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute cache; manual refresh bypasses cache

const COUNTRY_CONFIG: Record<
  string,
  { name: string; currency: string; symbol: string; gl: string; hl: string; retailers: string[] }
> = {
  IN: {
    name: 'India',
    currency: 'INR',
    symbol: '₹',
    gl: 'in',
    hl: 'en',
    retailers: ['Amazon India', 'Flipkart', 'Croma', 'Reliance Digital', 'Vijay Sales'],
  },
  US: {
    name: 'United States',
    currency: 'USD',
    symbol: '$',
    gl: 'us',
    hl: 'en',
    retailers: ['Amazon', 'Best Buy', 'Walmart', 'Target', 'B&H Photo'],
  },
  GB: {
    name: 'United Kingdom',
    currency: 'GBP',
    symbol: '£',
    gl: 'gb',
    hl: 'en',
    retailers: ['Amazon UK', 'Currys', 'Argos', 'John Lewis'],
  },
  AE: {
    name: 'UAE',
    currency: 'AED',
    symbol: 'AED ',
    gl: 'ae',
    hl: 'en',
    retailers: ['Amazon.ae', 'Noon', 'Sharaf DG', 'Jumbo'],
  },
  SG: {
    name: 'Singapore',
    currency: 'SGD',
    symbol: 'S$',
    gl: 'sg',
    hl: 'en',
    retailers: ['Amazon SG', 'Shopee', 'Lazada', 'Challenger'],
  },
};

const MODEL_MODIFIERS = [
  'pro',
  'plus',
  'lite',
  'ultra',
  'max',
  'mini',
  'neo',
  'fe',
  'se',
  'air',
  'fold',
  'flip',
  'edge',
  'turbo',
  'note',
  'gt',
  'prime',
  'play',
  'go',
  'studio',
  'slim',
];

const KNOWN_BRANDS = [
  'Apple',
  'Samsung',
  'Vivo',
  'OPPO',
  'OnePlus',
  'Xiaomi',
  'Redmi',
  'POCO',
  'Realme',
  'Motorola',
  'Google',
  'Nothing',
  'iQOO',
  'HP',
  'Dell',
  'Lenovo',
  'ASUS',
  'Acer',
  'MSI',
  'Sony',
  'Bose',
  'JBL',
  'Sennheiser',
  'LG',
  'Canon',
  'Nikon',
  'Fujifilm',
  'Panasonic',
  'Whirlpool',
  'Bosch',
  'Philips',
  'Dyson',
];

const COLOR_WORDS = [
  'black',
  'white',
  'blue',
  'silver',
  'grey',
  'gray',
  'gold',
  'green',
  'purple',
  'violet',
  'pink',
  'red',
  'orange',
  'titanium',
  'graphite',
  'midnight',
  'starlight',
  'coral',
  'lavender',
  'sage',
  'teal',
  'bronze',
  'yellow',
];

export interface PriceListing {
  id: string;
  title: string;
  retailer: string;
  retailerDomain: string;
  price: number;
  originalPrice: number | null;
  discountPct: number | null;
  currency: string;
  currencySymbol: string;
  imageUrl: string | null;
  productUrl: string;
  seller: string | null;
  availability: string | null;
  delivery: string | null;
  rating: number | null;
  reviewsCount: number | null;
  condition: 'New' | 'Refurbished' | 'Used';
  brand: string | null;
  ram: string | null;
  storage: string | null;
  color: string | null;
  variantKey: string;
  exactMatch: boolean;
  mismatchReason: string | null;
  sourceProvider: string;
  verifiedLive: boolean;
  lastUpdated: string;
}

interface CacheEntry {
  fetchedAt: number;
  listings: PriceListing[];
  providerUsed: string;
}

const cache = new Map<string, CacheEntry>();

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function parsePriceNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val !== 'string') return null;
  const cleaned = val.replace(/[^0-9.,]/g, '');
  if (!cleaned) return null;
  // Handle commas as thousands separators (e.g., 69,999.00)
  const normalized = cleaned.replace(/,/g, '');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function safeDomain(urlStr: string, fallbackSource: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./i, '');
  } catch {
    return fallbackSource.toLowerCase().replace(/[^a-z0-9]+/g, '');
  }
}

function normalizeRetailerName(rawSource: string, urlStr: string): string {
  const s = `${rawSource} ${urlStr}`.toLowerCase();
  if (s.includes('amazon.in') || (s.includes('amazon') && s.includes('india'))) return 'Amazon India';
  if (s.includes('flipkart')) return 'Flipkart';
  if (s.includes('croma')) return 'Croma';
  if (s.includes('reliancedigital') || s.includes('reliance digital')) return 'Reliance Digital';
  if (s.includes('vijaysales') || s.includes('vijay sales')) return 'Vijay Sales';
  if (s.includes('tatacliq') || s.includes('tata cliq')) return 'Tata CLiQ';
  if (s.includes('jiomart')) return 'JioMart';
  if (s.includes('apple.com')) return 'Apple Store';
  if (s.includes('samsung.com')) return 'Samsung Store';
  if (s.includes('vivo.com')) return 'Vivo e-Store';
  return rawSource.trim() || 'Online Store';
}

function extractBrand(title: string): string | null {
  for (const brand of KNOWN_BRANDS) {
    const re = new RegExp(`\\b${brand}\\b`, 'i');
    if (re.test(title)) return brand;
  }
  return null;
}

function extractRam(title: string): string | null {
  // Match "8 GB RAM", "16GB RAM", or leading pair like "8/128GB"
  const m1 = title.match(/\b(2|3|4|6|8|12|16|18|24|32|36|48|64)\s*GB\s*(?:LPDDR\dX?\s*)?(?:DDR\d\s*)?RAM\b/i);
  if (m1) return `${m1[1]}GB`;
  const m2 = title.match(/\b(4|6|8|12|16|24|32)\s*\/\s*(64|128|256|512|1024)\s*GB\b/i);
  if (m2) return `${m2[1]}GB`;
  const m3 = title.match(/\b(4|6|8|12|16)\s*GB\s*(?:\+|,|\/)\s*(64|128|256|512)\s*GB\b/i);
  if (m3) return `${m3[1]}GB`;
  return null;
}

function extractStorage(title: string): string | null {
  const mTb = title.match(/\b(1|2|4)\s*TB\b/i);
  if (mTb) return `${mTb[1]}TB`;
  const mPair = title.match(/\b(?:4|6|8|12|16)\s*(?:GB)?\s*(?:\+|,|\/)\s*(64|128|256|512)\s*GB\b/i);
  if (mPair) return `${mPair[1]}GB`;
  const mSsd = title.match(/\b(128|256|512|1024)\s*GB\s*(?:SSD|NVMe|ROM|Storage|Internal)?\b/i);
  if (mSsd) return `${mSsd[1]}GB`;
  const mPhone = title.match(/\b(64|128|256|512)\s*GB\b/i);
  if (mPhone) return `${mPhone[1]}GB`;
  return null;
}

function extractColor(title: string): string | null {
  const lower = title.toLowerCase();
  for (const c of COLOR_WORDS) {
    const re = new RegExp(`\\b${c}\\b`, 'i');
    if (re.test(lower)) {
      return c.charAt(0).toUpperCase() + c.slice(1);
    }
  }
  return null;
}

function extractCondition(title: string, extraText = ''): 'New' | 'Refurbished' | 'Used' {
  const combined = `${title} ${extraText}`.toLowerCase();
  if (/\b(refurbished|renewed|reconditioned|unboxed|open box)\b/.test(combined)) return 'Refurbished';
  if (/\b(used|pre-owned|second hand|preowned)\b/.test(combined)) return 'Used';
  return 'New';
}

function stripPriceClauses(query: string): string {
  return query
    .replace(/\b(?:under|below|less than|within|upto|up to|max)\s*(?:rs\.?|inr|₹|\$|£)?\s*[\d,]+(?:\s*k)?\b/gi, '')
    .replace(/\b(?:for|best|cheapest|lowest price|compare|find)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function checkExactModelMatch(
  query: string,
  title: string
): { exactMatch: boolean; mismatchReason: string | null } {
  const cleanedQ = stripPriceClauses(query).toLowerCase();
  const lowerT = title.toLowerCase();

  // Detect generic category searches like "laptop under 70000", "samsung galaxy phone"
  const hasSpecificModelNumber = /\b[a-z]*\d+[a-z]*\b/.test(cleanedQ);
  if (!hasSpecificModelNumber) {
    return { exactMatch: true, mismatchReason: null };
  }

  // Require all core query tokens to appear in title
  const tokens = cleanedQ
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !['the', 'and', 'with', 'new', '5g', '4g', 'phone', 'mobile', 'laptop'].includes(t));

  for (const tok of tokens) {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i');
    if (!re.test(lowerT)) {
      return {
        exactMatch: false,
        mismatchReason: `Missing model token "${tok}"`,
      };
    }
  }

  // Strict modifier rejection: e.g. searching "Vivo V70" must exclude "Vivo V70 Pro", "Vivo V70 Lite", "Vivo V70e"
  for (const mod of MODEL_MODIFIERS) {
    const qHasMod = new RegExp(`\\b${mod}\\b`, 'i').test(cleanedQ);
    if (qHasMod) continue;
    // Check modifier right after model number tokens (within 1 word)
    const modelNums = tokens.filter((t) => /\d/.test(t));
    for (const mn of modelNums) {
      const esc = mn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const attachedMod = new RegExp(`\\b${esc}\\s*${mod}\\b`, 'i');
      if (attachedMod.test(lowerT)) {
        return {
          exactMatch: false,
          mismatchReason: `Different model variant ("${mn.toUpperCase()} ${mod.toUpperCase()}")`,
        };
      }
      // Single-letter suffix like V70e / V70s / S25e
      const letterSuffix = new RegExp(`\\b${esc}[esx]\\b`, 'i');
      if (letterSuffix.test(lowerT) && !letterSuffix.test(cleanedQ)) {
        return {
          exactMatch: false,
          mismatchReason: `Different model suffix variant`,
        };
      }
    }
  }

  // Exclude obvious accessories when searching for a device (case, cover, charger, glass)
  const accessoryTerms = /\b(back cover|phone case|mobile cover|tempered glass|screen guard|screen protector|charger only|usb cable|skin sticker|flip cover)\b/i;
  if (!accessoryTerms.test(cleanedQ) && accessoryTerms.test(lowerT)) {
    return {
      exactMatch: false,
      mismatchReason: 'Accessory listing, not main device',
    };
  }

  return { exactMatch: true, mismatchReason: null };
}

function buildVariantKey(ram: string | null, storage: string | null, color: string | null): string {
  const parts = [ram, storage, color].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Standard / Unspecified';
}

function buildListing(params: {
  title: string;
  source: string;
  url: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string | null;
  seller: string | null;
  availability: string | null;
  delivery: string | null;
  rating: number | null;
  reviewsCount: number | null;
  currency: string;
  currencySymbol: string;
  query: string;
  sourceProvider: string;
  nowIso: string;
  idx: number;
}): PriceListing {
  const retailer = normalizeRetailerName(params.source, params.url);
  const retailerDomain = safeDomain(params.url, retailer);
  const ram = extractRam(params.title);
  const storage = extractStorage(params.title);
  const color = extractColor(params.title);
  const brand = extractBrand(params.title);
  const condition = extractCondition(params.title, params.availability || '');
  const match = checkExactModelMatch(params.query, params.title);

  let discountPct: number | null = null;
  if (params.originalPrice && params.originalPrice > params.price) {
    discountPct = Math.round(((params.originalPrice - params.price) / params.originalPrice) * 100);
  }

  return {
    id: `${params.sourceProvider}-${retailerDomain}-${params.idx}-${Math.round(params.price)}`,
    title: params.title.trim(),
    retailer,
    retailerDomain,
    price: params.price,
    originalPrice: params.originalPrice && params.originalPrice > params.price ? params.originalPrice : null,
    discountPct,
    currency: params.currency,
    currencySymbol: params.currencySymbol,
    imageUrl: params.imageUrl && /^https?:\/\//i.test(params.imageUrl) ? params.imageUrl : null,
    productUrl: params.url,
    seller: params.seller,
    availability: params.availability,
    delivery: params.delivery,
    rating: params.rating,
    reviewsCount: params.reviewsCount,
    condition,
    brand,
    ram,
    storage,
    color,
    variantKey: buildVariantKey(ram, storage, color),
    exactMatch: match.exactMatch,
    mismatchReason: match.mismatchReason,
    sourceProvider: params.sourceProvider,
    verifiedLive: true,
    lastUpdated: params.nowIso,
  };
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromSerpApi(
  apiKey: string,
  query: string,
  countryCode: string
): Promise<PriceListing[]> {
  const cfg = COUNTRY_CONFIG[countryCode] || COUNTRY_CONFIG.IN;
  const params = new URLSearchParams({
    engine: 'google_shopping',
    q: query,
    gl: cfg.gl,
    hl: cfg.hl,
    api_key: apiKey,
    num: '24',
  });
  const res = await fetchWithTimeout(`https://serpapi.com/search.json?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`SerpAPI returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    error?: string;
    shopping_results?: Array<{
      title?: string;
      link?: string;
      product_link?: string;
      source?: string;
      price?: string;
      extracted_price?: number;
      old_price?: string;
      extracted_old_price?: number;
      thumbnail?: string;
      delivery?: string;
      rating?: number;
      reviews?: number;
      second_hand_condition?: string;
      tag?: string;
    }>;
  };
  if (data.error) throw new Error(data.error);

  const nowIso = new Date().toISOString();
  const out: PriceListing[] = [];
  for (let i = 0; i < (data.shopping_results || []).length; i++) {
    const item = data.shopping_results![i];
    const url = item.link || item.product_link || '';
    const price = item.extracted_price || parsePriceNumber(item.price);
    if (!item.title || !price || !/^https?:\/\//i.test(url)) continue;

    const oldPrice = item.extracted_old_price || parsePriceNumber(item.old_price);
    out.push(
      buildListing({
        title: item.title,
        source: item.source || 'Online Store',
        url,
        price,
        originalPrice: oldPrice,
        imageUrl: item.thumbnail || null,
        seller: item.source || null,
        availability: item.second_hand_condition || item.tag || 'Available (check retailer)',
        delivery: item.delivery || null,
        rating: typeof item.rating === 'number' ? item.rating : null,
        reviewsCount: typeof item.reviews === 'number' ? item.reviews : null,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        query,
        sourceProvider: 'serpapi-google-shopping',
        nowIso,
        idx: i,
      })
    );
  }
  return out;
}

async function fetchFromSerper(
  apiKey: string,
  query: string,
  countryCode: string
): Promise<PriceListing[]> {
  const cfg = COUNTRY_CONFIG[countryCode] || COUNTRY_CONFIG.IN;
  const res = await fetchWithTimeout('https://google.serper.dev/shopping', {
    method: 'POST',
    headers: {
      'X-API-KEY': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      q: query,
      gl: cfg.gl,
      hl: cfg.hl,
      num: 24,
    }),
  });
  if (!res.ok) {
    throw new Error(`Serper Shopping API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    shopping?: Array<{
      title?: string;
      source?: string;
      link?: string;
      price?: string;
      delivery?: string;
      imageUrl?: string;
      rating?: number;
      ratingCount?: number;
    }>;
  };
  const nowIso = new Date().toISOString();
  const out: PriceListing[] = [];
  for (let i = 0; i < (data.shopping || []).length; i++) {
    const item = data.shopping![i];
    const url = item.link || '';
    const price = parsePriceNumber(item.price);
    if (!item.title || !price || !/^https?:\/\//i.test(url)) continue;

    out.push(
      buildListing({
        title: item.title,
        source: item.source || 'Online Store',
        url,
        price,
        originalPrice: null,
        imageUrl: item.imageUrl || null,
        seller: item.source || null,
        availability: 'Check retailer stock',
        delivery: item.delivery || null,
        rating: typeof item.rating === 'number' ? item.rating : null,
        reviewsCount: typeof item.ratingCount === 'number' ? item.ratingCount : null,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        query,
        sourceProvider: 'serper-google-shopping',
        nowIso,
        idx: i,
      })
    );
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let q = '';
  let country = 'IN';
  let refresh = false;

  if (req.method === 'GET') {
    const url = new URL(req.url);
    q = (url.searchParams.get('q') || '').trim();
    country = (url.searchParams.get('country') || 'IN').toUpperCase();
    refresh = url.searchParams.get('refresh') === 'true';
  } else if (req.method === 'POST') {
    try {
      const body = (await req.json()) as { q?: string; country?: string; refresh?: boolean };
      q = (body.q || '').trim();
      country = (body.country || 'IN').toUpperCase();
      refresh = Boolean(body.refresh);
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }, 400);
    }
  } else {
    return jsonResponse({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  if (!COUNTRY_CONFIG[country]) country = 'IN';
  const cfg = COUNTRY_CONFIG[country];

  if (!q || q.length < 2) {
    return jsonResponse(
      {
        error: 'Enter at least 2 characters (product name, brand, or model number).',
        code: 'INVALID_QUERY',
      },
      400
    );
  }

  const serpApiKey = Deno.env.get('SERPAPI_API_KEY')?.trim();
  const serperKey = Deno.env.get('SERPER_API_KEY')?.trim();

  if (!serpApiKey && !serperKey) {
    return jsonResponse(
      {
        configured: false,
        code: 'SHOPPING_PROVIDER_NOT_CONFIGURED',
        error:
          'No authorized live shopping API key is configured in Supabase Edge Function secrets yet. Add SERPAPI_API_KEY (SerpAPI Google Shopping) or SERPER_API_KEY (Serper.dev Shopping) in Supabase Secrets to retrieve live verified prices.',
        country,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        listings: [],
        retailerStatus: cfg.retailers.map((name) => ({
          name,
          status: 'unavailable',
          reason: 'Direct retailer API requires partner credentials; awaiting SERPAPI_API_KEY or SERPER_API_KEY.',
        })),
        lastUpdated: new Date().toISOString(),
      },
      503
    );
  }

  const cacheKey = `${country}:${q.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    const exact = cached.listings.filter((x) => x.exactMatch).sort((a, b) => a.price - b.price);
    const others = cached.listings.filter((x) => !x.exactMatch).sort((a, b) => a.price - b.price);
    return jsonResponse(
      {
        configured: true,
        query: q,
        country,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        dataFreshness: 'cached',
        providerUsed: cached.providerUsed,
        lastUpdated: new Date(cached.fetchedAt).toISOString(),
        exactCount: exact.length,
        otherVariantsCount: others.length,
        listings: exact,
        otherListings: others,
        retailerStatus: cfg.retailers.map((name) => {
          const hasMatch = exact.some((l) => l.retailer.toLowerCase().includes(name.toLowerCase().split(' ')[0]));
          return { name, status: hasMatch ? 'active' : 'no-listing', reason: hasMatch ? 'Verified listing returned' : 'No matching listing returned for this query' };
        }),
      },
      200
    );
  }

  try {
    let listings: PriceListing[] = [];
    let providerUsed = '';

    if (serpApiKey) {
      listings = await fetchFromSerpApi(serpApiKey, q, country);
      providerUsed = 'serpapi-google-shopping';
    } else if (serperKey) {
      listings = await fetchFromSerper(serperKey, q, country);
      providerUsed = 'serper-google-shopping';
    }

    // Deduplicate identical URL + price pairs
    const seen = new Set<string>();
    const deduped = listings.filter((item) => {
      const key = `${item.productUrl.split('?')[0]}|${Math.round(item.price)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const fetchedAt = Date.now();
    cache.set(cacheKey, { fetchedAt, listings: deduped, providerUsed });

    const exact = deduped.filter((x) => x.exactMatch).sort((a, b) => a.price - b.price);
    const others = deduped.filter((x) => !x.exactMatch).sort((a, b) => a.price - b.price);

    return jsonResponse(
      {
        configured: true,
        query: q,
        country,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        dataFreshness: 'live',
        providerUsed,
        lastUpdated: new Date(fetchedAt).toISOString(),
        exactCount: exact.length,
        otherVariantsCount: others.length,
        listings: exact,
        otherListings: others,
        retailerStatus: cfg.retailers.map((name) => {
          const hasMatch = exact.some((l) => l.retailer.toLowerCase().includes(name.toLowerCase().split(' ')[0]));
          return {
            name,
            status: hasMatch ? 'active' : 'no-listing',
            reason: hasMatch ? 'Verified listing returned' : 'No matching listing returned for this query',
          };
        }),
      },
      200
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Shopping provider request failed.';
    console.error('[lifewise-prices] Provider error:', msg);
    return jsonResponse(
      {
        configured: true,
        code: 'SHOPPING_PROVIDER_ERROR',
        error: `Live shopping provider request failed: ${msg}`,
        country,
        currency: cfg.currency,
        currencySymbol: cfg.symbol,
        listings: [],
        lastUpdated: new Date().toISOString(),
      },
      502
    );
  }
});
