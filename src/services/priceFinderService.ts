import { supabase } from '../lib/supabase';

export type PriceSourceType = 'user-submitted' | 'live-verified' | 'external';

export interface ParsedVariant {
  brand: string | null;
  ram: string | null;
  storage: string | null;
  color: string | null;
  sizeCapacity: string | null;
  generation: string | null;
  variantKey: string;
}

export interface RetailerSearchCard {
  id: 'amazon-in' | 'flipkart' | 'croma' | 'reliance-digital' | 'vijay-sales' | 'google';
  name: string;
  domain: string;
  shortCode: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  searchUrl: string;
  isGeneralWebSearch: boolean;
  note: string;
}

export interface ParsedProductLink {
  valid: boolean;
  error?: string;
  normalizedUrl: string;
  domain: string;
  retailer: string;
  isKnownIndianRetailer: boolean;
  asin: string | null;
  suggestedTitle: string;
  variant: ParsedVariant;
  externalHistoryLinks: Array<{
    name: string;
    url: string;
    directLookup: boolean;
    note: string;
  }>;
}

export interface SavedProductRecord {
  id: string;
  title: string;
  brand?: string | null;
  model_key: string;
  variant?: string | null;
  ram?: string | null;
  storage?: string | null;
  color?: string | null;
  size_capacity?: string | null;
  generation?: string | null;
  retailer: string;
  country: string;
  currency: string;
  current_price: number;
  product_url: string;
  condition: string;
  verification_status: string;
  last_price_checked_at: string;
  created_at: string;
}

export interface RetailerLinkRecord {
  id: string;
  product_id?: string | null;
  retailer: string;
  retailer_domain: string;
  product_url: string;
  extracted_title?: string | null;
  extracted_asin?: string | null;
  brand?: string | null;
  model_key?: string | null;
  variant?: string | null;
  created_at: string;
}

export interface PriceObservationRecord {
  id: string;
  product_id?: string | null;
  product_title: string;
  brand?: string | null;
  model_key: string;
  variant?: string | null;
  ram?: string | null;
  storage?: string | null;
  color?: string | null;
  size_capacity?: string | null;
  generation?: string | null;
  retailer: string;
  price: number;
  currency: string;
  product_url?: string | null;
  source_type: PriceSourceType;
  observed_at: string;
  notes?: string | null;
}

export interface PriceAlertRecord {
  id: string;
  product_id?: string | null;
  query: string;
  model_key: string;
  variant?: string | null;
  target_price: number;
  currency: string;
  retailer?: string | null;
  is_active: boolean;
  last_checked_price?: number | null;
  triggered_at?: string | null;
  created_at: string;
}

const KNOWN_BRANDS = [
  'Apple', 'Samsung', 'Vivo', 'OPPO', 'OnePlus', 'Xiaomi', 'Redmi', 'POCO',
  'Realme', 'Motorola', 'Google', 'Nothing', 'iQOO', 'HP', 'Dell', 'Lenovo',
  'ASUS', 'Acer', 'MSI', 'Sony', 'Bose', 'JBL', 'Sennheiser', 'LG', 'Canon',
  'Nikon', 'Fujifilm', 'Panasonic', 'Whirlpool', 'Bosch', 'Philips', 'Dyson',
];

const COLOR_WORDS = [
  'black', 'white', 'blue', 'silver', 'grey', 'gray', 'gold', 'green',
  'purple', 'violet', 'pink', 'red', 'orange', 'titanium', 'graphite',
  'midnight', 'starlight', 'coral', 'lavender', 'sage', 'teal', 'bronze', 'yellow',
];

const LOCAL_SAVED_KEY = 'lifewise_pf_saved_v2';
const LOCAL_LINKS_KEY = 'lifewise_pf_links_v2';
const LOCAL_OBS_KEY = 'lifewise_pf_obs_v2';
const LOCAL_ALERTS_KEY = 'lifewise_pf_alerts_v2';

export const INDIAN_RETAILERS = [
  'Amazon India',
  'Flipkart',
  'Croma',
  'Reliance Digital',
  'Vijay Sales',
  'Other Retailer',
] as const;

export function formatINR(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
}

export function normalizeModelKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(?:under|below|less than|within|for|cheapest|best|find|compare|price|india)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseVariantDetails(text: string): ParsedVariant {
  const brand =
    KNOWN_BRANDS.find((b) => new RegExp(`\\b${b}\\b`, 'i').test(text)) || null;

  let ram: string | null = null;
  const ramMatch =
    text.match(/\b(2|3|4|6|8|12|16|18|24|32|36|48|64)\s*GB\s*(?:RAM|DDR\d|LPDDR\dX?)\b/i) ||
    text.match(/\b(4|6|8|12|16|24|32)\s*(?:GB)?\s*(?:\/|\+)\s*(64|128|256|512|1024)\s*GB\b/i) ||
    text.match(/\b(4|6|8|12|16)\s*GB\s+(?:64|128|256|512)\s*GB\b/i);
  if (ramMatch) ram = `${ramMatch[1]}GB`;

  let storage: string | null = null;
  const tbMatch = text.match(/\b(1|2|4)\s*TB\b/i);
  if (tbMatch) {
    storage = `${tbMatch[1]}TB`;
  } else {
    const pairMatch =
      text.match(/\b(?:4|6|8|12|16)\s*(?:GB)?\s*(?:\/|\+|\s)\s*(64|128|256|512|1024)\s*GB\b/i) ||
      text.match(/\b(64|128|256|512|1024)\s*GB\s*(?:SSD|NVMe|ROM|Storage)?\b/i);
    if (pairMatch) storage = `${pairMatch[1]}GB`;
  }

  let color: string | null = null;
  for (const c of COLOR_WORDS) {
    if (new RegExp(`\\b${c}\\b`, 'i').test(text)) {
      color = c[0].toUpperCase() + c.slice(1);
      break;
    }
  }

  const sizeMatch = text.match(/\b(\d{1,3}(?:\.\d)?\s*(?:inch|inches|"|cm|litre|litres|ltr|kg|ton|w|mah))\b/i);
  const sizeCapacity = sizeMatch ? sizeMatch[1].trim() : null;

  const genMatch = text.match(/\b(\d+(?:st|nd|rd|th)\s*gen|gen\s*\d+|m[1-5]\s*(?:pro|max)?|202\d)\b/i);
  const generation = genMatch ? genMatch[1].trim() : null;

  const parts = [
    ram ? `${ram} RAM` : null,
    storage ? `${storage}` : null,
    color,
    sizeCapacity,
    generation,
  ].filter(Boolean) as string[];

  return {
    brand,
    ram,
    storage,
    color,
    sizeCapacity,
    generation,
    variantKey: parts.length > 0 ? parts.join(' · ') : 'Standard / Specify variant',
  };
}

/**
 * Verified public search URL formats (NO API keys, NO scraping).
 * Clearly labelled as retailer search results until the user checks the exact listing.
 */
export function buildRetailerSearchLinks(rawQuery: string): RetailerSearchCard[] {
  const clean = rawQuery.trim();
  const enc = encodeURIComponent(clean);
  const plus = clean.replace(/\s+/g, '+');
  const vijaySlug = encodeURIComponent(clean.replace(/[^a-zA-Z0-9\s-]/g, ' ').trim().replace(/\s+/g, '-'));

  return [
    {
      id: 'amazon-in',
      name: 'Amazon India',
      domain: 'amazon.in',
      shortCode: 'a',
      accentBg: 'bg-amber-400/20',
      accentText: 'text-amber-200',
      accentBorder: 'border-amber-300/35',
      searchUrl: `https://www.amazon.in/s?k=${enc}`,
      isGeneralWebSearch: false,
      note: 'Public Amazon India search results',
    },
    {
      id: 'flipkart',
      name: 'Flipkart',
      domain: 'flipkart.com',
      shortCode: 'F',
      accentBg: 'bg-sky-400/20',
      accentText: 'text-sky-200',
      accentBorder: 'border-sky-300/35',
      searchUrl: `https://www.flipkart.com/search?q=${enc}`,
      isGeneralWebSearch: false,
      note: 'Public Flipkart search results',
    },
    {
      id: 'croma',
      name: 'Croma',
      domain: 'croma.com',
      shortCode: 'C',
      accentBg: 'bg-emerald-400/20',
      accentText: 'text-emerald-200',
      accentBorder: 'border-emerald-300/35',
      searchUrl: `https://www.croma.com/searchB?q=${enc}`,
      isGeneralWebSearch: false,
      note: 'Public Croma electronics search',
    },
    {
      id: 'reliance-digital',
      name: 'Reliance Digital',
      domain: 'reliancedigital.in',
      shortCode: 'R',
      accentBg: 'bg-blue-400/20',
      accentText: 'text-blue-200',
      accentBorder: 'border-blue-300/35',
      searchUrl: `https://www.reliancedigital.in/search?q=${enc}`,
      isGeneralWebSearch: false,
      note: 'Public Reliance Digital search',
    },
    {
      id: 'vijay-sales',
      name: 'Vijay Sales',
      domain: 'vijaysales.com',
      shortCode: 'VS',
      accentBg: 'bg-rose-400/20',
      accentText: 'text-rose-200',
      accentBorder: 'border-rose-300/35',
      searchUrl: `https://www.vijaysales.com/search/${vijaySlug}`,
      isGeneralWebSearch: false,
      note: 'Public Vijay Sales search path',
    },
    {
      id: 'google',
      name: 'Google Web Search',
      domain: 'google.com',
      shortCode: 'G',
      accentBg: 'bg-purple-400/20',
      accentText: 'text-purple-200',
      accentBorder: 'border-purple-300/35',
      searchUrl: `https://www.google.com/search?q=${encodeURIComponent(plus.replace(/\+/g, ' ') + ' price India')}`,
      isGeneralWebSearch: true,
      note: 'Broad web price lookup across stores',
    },
  ];
}

export function getExternalPriceHistoryLinks(params?: {
  productUrl?: string | null;
  asin?: string | null;
  query?: string | null;
}): Array<{ name: string; url: string; directLookup: boolean; note: string }> {
  const links: Array<{ name: string; url: string; directLookup: boolean; note: string }> = [];

  if (params?.asin) {
    links.push({
      name: 'Keepa (Amazon India)',
      url: `https://keepa.com/#!product/10-${encodeURIComponent(params.asin)}`,
      directLookup: true,
      note: 'Direct Keepa chart for this Amazon India ASIN (external service).',
    });
  } else {
    links.push({
      name: 'Keepa',
      url: 'https://keepa.com/',
      directLookup: false,
      note: 'Opens Keepa homepage. Search or paste an Amazon India link there (external service).',
    });
  }

  links.push({
    name: 'PriceHistory.app',
    url: 'https://pricehistory.app/',
    directLookup: false,
    note: 'Opens PriceHistory.app homepage. Paste your product link there to check external history (external service, not LIFEWISE AI data).',
  });

  if (params?.query && params.query.trim().length >= 2) {
    links.push({
      name: 'Google Price Search',
      url: `https://www.google.com/search?q=${encodeURIComponent(params.query.trim() + ' price history India')}`,
      directLookup: true,
      note: 'External web search for published price-history pages.',
    });
  }

  return links;
}

/**
 * Safely validates a pasted retailer product URL and extracts ONLY permitted URL-slug metadata.
 * NEVER fetches, scrapes, or bypasses anti-bot/CAPTCHA protections.
 */
export function parseRetailerProductUrl(rawInput: string): ParsedProductLink {
  const trimmed = rawInput.trim();
  const emptyVariant = parseVariantDetails('');
  if (!trimmed) {
    return {
      valid: false,
      error: 'Paste a product URL starting with https://',
      normalizedUrl: '',
      domain: '',
      retailer: '',
      isKnownIndianRetailer: false,
      asin: null,
      suggestedTitle: '',
      variant: emptyVariant,
      externalHistoryLinks: [],
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      valid: false,
      error: 'Invalid URL format. Example: https://www.amazon.in/dp/B0...',
      normalizedUrl: '',
      domain: '',
      retailer: '',
      isKnownIndianRetailer: false,
      asin: null,
      suggestedTitle: '',
      variant: emptyVariant,
      externalHistoryLinks: [],
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Only http:// and https:// product links are supported.',
      normalizedUrl: '',
      domain: '',
      retailer: '',
      isKnownIndianRetailer: false,
      asin: null,
      suggestedTitle: '',
      variant: emptyVariant,
      externalHistoryLinks: [],
    };
  }

  const domain = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  let retailer = domain;
  let isKnownIndianRetailer = false;

  if (domain.includes('amazon.in') || domain === 'amzn.in' || domain === 'amzn.to') {
    retailer = 'Amazon India';
    isKnownIndianRetailer = true;
  } else if (domain.includes('flipkart.com') || domain === 'fkrt.it') {
    retailer = 'Flipkart';
    isKnownIndianRetailer = true;
  } else if (domain.includes('croma.com')) {
    retailer = 'Croma';
    isKnownIndianRetailer = true;
  } else if (domain.includes('reliancedigital.in')) {
    retailer = 'Reliance Digital';
    isKnownIndianRetailer = true;
  } else if (domain.includes('vijaysales.com')) {
    retailer = 'Vijay Sales';
    isKnownIndianRetailer = true;
  } else if (domain.includes('tatacliq.com')) {
    retailer = 'Tata CLiQ';
    isKnownIndianRetailer = true;
  } else if (domain.includes('jiomart.com')) {
    retailer = 'JioMart';
    isKnownIndianRetailer = true;
  }

  // Extract Amazon ASIN purely from URL path (no network call)
  let asin: string | null = null;
  if (retailer === 'Amazon India' || domain.includes('amazon.')) {
    const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product|product)\/([A-Z0-9]{10})(?:\/|$|\?)/i);
    if (asinMatch?.[1]) asin = asinMatch[1].toUpperCase();
  }

  // Extract readable slug from URL path (e.g. /vivo-v70-12gb-256gb-black/p/...)
  const segments = parsed.pathname
    .split('/')
    .filter((s) => s && s.length >= 6 && !/^(dp|gp|product|p|itm|buy|search|searchb)$/i.test(s) && !/^[A-Z0-9]{10}$/i.test(s));
  const bestSlug = segments.sort((a, b) => b.length - a.length)[0] || '';
  const suggestedTitle = bestSlug
    ? bestSlug
        .replace(/[-_+]+/g, ' ')
        .replace(/\b\w/g, (m) => m.toUpperCase())
        .trim()
        .slice(0, 120)
    : '';

  const variant = parseVariantDetails(suggestedTitle);

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    domain,
    retailer,
    isKnownIndianRetailer,
    asin,
    suggestedTitle,
    variant,
    externalHistoryLinks: getExternalPriceHistoryLinks({
      productUrl: parsed.toString(),
      asin,
      query: suggestedTitle,
    }),
  };
}

/* ---------------- Persistence (Supabase RLS when signed in, localStorage fallback for guests) ---------------- */

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadAllPriceFinderData(userId: string | null): Promise<{
  savedProducts: SavedProductRecord[];
  retailerLinks: RetailerLinkRecord[];
  observations: PriceObservationRecord[];
  alerts: PriceAlertRecord[];
}> {
  if (supabase && userId) {
    const [prodRes, linkRes, obsRes, alertRes] = await Promise.all([
      supabase.from('saved_products').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(60),
      supabase.from('retailer_product_links').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(60),
      supabase.from('price_observations').select('*').eq('user_id', userId).order('observed_at', { ascending: false }).limit(200),
      supabase.from('price_alerts').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
    ]);
    return {
      savedProducts: (prodRes.data || []) as SavedProductRecord[],
      retailerLinks: (linkRes.data || []) as RetailerLinkRecord[],
      observations: (obsRes.data || []) as PriceObservationRecord[],
      alerts: (alertRes.data || []) as PriceAlertRecord[],
    };
  }

  return {
    savedProducts: readLocal<SavedProductRecord>(LOCAL_SAVED_KEY),
    retailerLinks: readLocal<RetailerLinkRecord>(LOCAL_LINKS_KEY),
    observations: readLocal<PriceObservationRecord>(LOCAL_OBS_KEY),
    alerts: readLocal<PriceAlertRecord>(LOCAL_ALERTS_KEY),
  };
}

export async function addSavedProductAndObservation(
  userId: string | null,
  input: {
    title: string;
    retailer: string;
    price: number;
    currency?: string;
    productUrl?: string;
    brand?: string | null;
    ram?: string | null;
    storage?: string | null;
    color?: string | null;
    sizeCapacity?: string | null;
    generation?: string | null;
    notes?: string;
    asin?: string | null;
    retailerDomain?: string;
    saveLink?: boolean;
  }
): Promise<{
  product: SavedProductRecord;
  observation: PriceObservationRecord;
  link?: RetailerLinkRecord;
}> {
  const now = new Date().toISOString();
  const currency = input.currency || 'INR';
  const variantParts = [
    input.ram ? `${input.ram} RAM` : null,
    input.storage || null,
    input.color || null,
    input.sizeCapacity || null,
    input.generation || null,
  ].filter(Boolean) as string[];
  const variantStr = variantParts.length ? variantParts.join(' · ') : 'Standard';
  const modelKey = normalizeModelKey(`${input.title} ${input.ram || ''} ${input.storage || ''} ${input.color || ''}`);
  const safeUrl = input.productUrl?.trim() || buildRetailerSearchLinks(input.title)[0].searchUrl;

  let product: SavedProductRecord = {
    id: `prod-${Date.now()}`,
    title: input.title.trim(),
    brand: input.brand || null,
    model_key: modelKey,
    variant: variantStr,
    ram: input.ram || null,
    storage: input.storage || null,
    color: input.color || null,
    size_capacity: input.sizeCapacity || null,
    generation: input.generation || null,
    retailer: input.retailer,
    country: 'IN',
    currency,
    current_price: input.price,
    product_url: safeUrl,
    condition: 'New',
    verification_status: 'user-submitted',
    last_price_checked_at: now,
    created_at: now,
  };

  let observation: PriceObservationRecord = {
    id: `obs-${Date.now()}`,
    product_id: product.id,
    product_title: input.title.trim(),
    brand: input.brand || null,
    model_key: modelKey,
    variant: variantStr,
    ram: input.ram || null,
    storage: input.storage || null,
    color: input.color || null,
    size_capacity: input.sizeCapacity || null,
    generation: input.generation || null,
    retailer: input.retailer,
    price: input.price,
    currency,
    product_url: safeUrl,
    source_type: 'user-submitted',
    observed_at: now,
    notes: input.notes || null,
  };

  let link: RetailerLinkRecord | undefined;

  if (supabase && userId) {
    const { data: prodData } = await supabase
      .from('saved_products')
      .insert({
        user_id: userId,
        title: product.title,
        brand: product.brand,
        model_key: product.model_key,
        variant: product.variant,
        ram: product.ram,
        storage: product.storage,
        color: product.color,
        size_capacity: product.size_capacity,
        generation: product.generation,
        retailer: product.retailer,
        country: product.country,
        currency: product.currency,
        current_price: product.current_price,
        product_url: product.product_url,
        condition: product.condition,
        verification_status: 'user-submitted',
        last_price_checked_at: now,
      })
      .select('*')
      .single();
    if (prodData) product = prodData as SavedProductRecord;

    const { data: obsData } = await supabase
      .from('price_observations')
      .insert({
        user_id: userId,
        product_id: product.id,
        product_title: observation.product_title,
        brand: observation.brand,
        model_key: observation.model_key,
        variant: observation.variant,
        ram: observation.ram,
        storage: observation.storage,
        color: observation.color,
        size_capacity: observation.size_capacity,
        generation: observation.generation,
        retailer: observation.retailer,
        price: observation.price,
        currency: observation.currency,
        product_url: observation.product_url,
        source_type: 'user-submitted',
        observed_at: now,
        notes: observation.notes,
      })
      .select('*')
      .single();
    if (obsData) observation = obsData as PriceObservationRecord;

    if (input.saveLink && input.productUrl) {
      const { data: linkData } = await supabase
        .from('retailer_product_links')
        .insert({
          user_id: userId,
          product_id: product.id,
          retailer: input.retailer,
          retailer_domain: input.retailerDomain || input.retailer.toLowerCase(),
          product_url: input.productUrl,
          extracted_title: input.title,
          extracted_asin: input.asin || null,
          brand: input.brand || null,
          model_key: modelKey,
          variant: variantStr,
        })
        .select('*')
        .single();
      if (linkData) link = linkData as RetailerLinkRecord;
    }

    return { product, observation, link };
  }

  // Local fallback for signed-out guests
  writeLocal(LOCAL_SAVED_KEY, [product, ...readLocal<SavedProductRecord>(LOCAL_SAVED_KEY)].slice(0, 60));
  writeLocal(LOCAL_OBS_KEY, [observation, ...readLocal<PriceObservationRecord>(LOCAL_OBS_KEY)].slice(0, 200));

  if (input.saveLink && input.productUrl) {
    link = {
      id: `lnk-${Date.now()}`,
      product_id: product.id,
      retailer: input.retailer,
      retailer_domain: input.retailerDomain || input.retailer.toLowerCase(),
      product_url: input.productUrl,
      extracted_title: input.title,
      extracted_asin: input.asin || null,
      brand: input.brand || null,
      model_key: modelKey,
      variant: variantStr,
      created_at: now,
    };
    writeLocal(LOCAL_LINKS_KEY, [link, ...readLocal<RetailerLinkRecord>(LOCAL_LINKS_KEY)].slice(0, 60));
  }

  return { product, observation, link };
}

export async function addPriceObservationOnly(
  userId: string | null,
  input: {
    productId?: string | null;
    productTitle: string;
    brand?: string | null;
    modelKey: string;
    variant?: string | null;
    ram?: string | null;
    storage?: string | null;
    color?: string | null;
    sizeCapacity?: string | null;
    generation?: string | null;
    retailer: string;
    price: number;
    currency?: string;
    productUrl?: string | null;
    observedAt?: string;
    notes?: string;
  }
): Promise<PriceObservationRecord> {
  const observedAt = input.observedAt || new Date().toISOString();
  let row: PriceObservationRecord = {
    id: `obs-${Date.now()}`,
    product_id: input.productId || null,
    product_title: input.productTitle,
    brand: input.brand || null,
    model_key: input.modelKey,
    variant: input.variant || 'Standard',
    ram: input.ram || null,
    storage: input.storage || null,
    color: input.color || null,
    size_capacity: input.sizeCapacity || null,
    generation: input.generation || null,
    retailer: input.retailer,
    price: input.price,
    currency: input.currency || 'INR',
    product_url: input.productUrl || null,
    source_type: 'user-submitted',
    observed_at: observedAt,
    notes: input.notes || null,
  };

  if (supabase && userId) {
    const { data } = await supabase
      .from('price_observations')
      .insert({
        user_id: userId,
        product_id: row.product_id,
        product_title: row.product_title,
        brand: row.brand,
        model_key: row.model_key,
        variant: row.variant,
        ram: row.ram,
        storage: row.storage,
        color: row.color,
        size_capacity: row.size_capacity,
        generation: row.generation,
        retailer: row.retailer,
        price: row.price,
        currency: row.currency,
        product_url: row.product_url,
        source_type: 'user-submitted',
        observed_at: observedAt,
        notes: row.notes,
      })
      .select('*')
      .single();
    if (data) row = data as PriceObservationRecord;
    return row;
  }

  writeLocal(LOCAL_OBS_KEY, [row, ...readLocal<PriceObservationRecord>(LOCAL_OBS_KEY)].slice(0, 200));
  return row;
}

export async function deleteSavedProduct(userId: string | null, id: string): Promise<void> {
  if (supabase && userId) {
    await supabase.from('saved_products').delete().eq('id', id).eq('user_id', userId);
  }
  writeLocal(LOCAL_SAVED_KEY, readLocal<SavedProductRecord>(LOCAL_SAVED_KEY).filter((x) => x.id !== id));
}

export async function deleteRetailerLink(userId: string | null, id: string): Promise<void> {
  if (supabase && userId) {
    await supabase.from('retailer_product_links').delete().eq('id', id).eq('user_id', userId);
  }
  writeLocal(LOCAL_LINKS_KEY, readLocal<RetailerLinkRecord>(LOCAL_LINKS_KEY).filter((x) => x.id !== id));
}

export async function deletePriceObservation(userId: string | null, id: string): Promise<void> {
  if (supabase && userId) {
    await supabase.from('price_observations').delete().eq('id', id).eq('user_id', userId);
  }
  writeLocal(LOCAL_OBS_KEY, readLocal<PriceObservationRecord>(LOCAL_OBS_KEY).filter((x) => x.id !== id));
}

export async function createUserPriceAlert(
  userId: string | null,
  alert: {
    query: string;
    model_key: string;
    variant?: string | null;
    target_price: number;
    currency?: string;
    retailer?: string | null;
    last_checked_price?: number | null;
  }
): Promise<PriceAlertRecord> {
  const now = new Date().toISOString();
  let row: PriceAlertRecord = {
    id: `alert-${Date.now()}`,
    query: alert.query,
    model_key: alert.model_key,
    variant: alert.variant || null,
    target_price: alert.target_price,
    currency: alert.currency || 'INR',
    retailer: alert.retailer || null,
    is_active: true,
    last_checked_price: alert.last_checked_price || null,
    triggered_at:
      alert.last_checked_price && alert.last_checked_price <= alert.target_price ? now : null,
    created_at: now,
  };
  if (supabase && userId) {
    const { data } = await supabase
      .from('price_alerts')
      .insert({
        user_id: userId,
        query: row.query,
        model_key: row.model_key,
        variant: row.variant,
        target_price: row.target_price,
        currency: row.currency,
        retailer: row.retailer,
        is_active: true,
        last_checked_price: row.last_checked_price,
        triggered_at: row.triggered_at,
      })
      .select('*')
      .single();
    if (data) row = data as PriceAlertRecord;
    return row;
  }
  writeLocal(LOCAL_ALERTS_KEY, [row, ...readLocal<PriceAlertRecord>(LOCAL_ALERTS_KEY)].slice(0, 50));
  return row;
}

export async function deleteUserPriceAlert(userId: string | null, id: string): Promise<void> {
  if (supabase && userId) {
    await supabase.from('price_alerts').delete().eq('id', id).eq('user_id', userId);
  }
  writeLocal(LOCAL_ALERTS_KEY, readLocal<PriceAlertRecord>(LOCAL_ALERTS_KEY).filter((x) => x.id !== id));
}

export {
  detectProductCategoryInfo,
  parseProductIdentity,
  resolveVerifiedProductImage,
  verifyExactProductMatch,
  type ProductCategoryKey,
  type VerifiedProductImage,
} from './productImageMatcher';
