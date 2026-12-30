import { supabase } from '../lib/supabase';

export type ProductCategoryKey =
  | 'mobile'
  | 'laptop'
  | 'tablet'
  | 'audio'
  | 'camera'
  | 'tv'
  | 'smartwatch'
  | 'appliance'
  | 'gaming'
  | 'accessory'
  | 'electronics';

export interface ParsedProductIdentity {
  rawQuery: string;
  brand: string | null;
  exactModel: string;
  modelTokens: string[];
  modelNumbers: string[];
  activeModifiers: string[];
  variant: string;
  color: string;
  category: ProductCategoryKey;
  categoryLabel: string;
  cacheKey: string;
}

export interface MatchVerificationResult {
  matched: boolean;
  reason: string;
}

export interface VerifiedProductImage {
  cacheKey: string;
  brand: string | null;
  exactModel: string;
  variant: string;
  color: string;
  category: ProductCategoryKey;
  categoryLabel: string;
  imageUrl: string | null;
  imageTitle: string | null;
  sourceName: string | null;
  sourcePageUrl: string | null;
  description: string | null;
  verificationStatus: 'verified' | 'unavailable';
  statusMessage: string;
  verifiedAt: string;
}

const KNOWN_BRANDS: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Apple', aliases: ['apple', 'iphone', 'ipad', 'macbook', 'airpods'] },
  { canonical: 'Samsung', aliases: ['samsung', 'galaxy'] },
  { canonical: 'Vivo', aliases: ['vivo'] },
  { canonical: 'OPPO', aliases: ['oppo'] },
  { canonical: 'OnePlus', aliases: ['oneplus', 'one plus'] },
  { canonical: 'Xiaomi', aliases: ['xiaomi', 'mi'] },
  { canonical: 'Redmi', aliases: ['redmi'] },
  { canonical: 'POCO', aliases: ['poco'] },
  { canonical: 'Realme', aliases: ['realme'] },
  { canonical: 'Motorola', aliases: ['motorola', 'moto'] },
  { canonical: 'Google', aliases: ['google', 'pixel'] },
  { canonical: 'Nothing', aliases: ['nothing'] },
  { canonical: 'iQOO', aliases: ['iqoo'] },
  { canonical: 'Honor', aliases: ['honor'] },
  { canonical: 'Nokia', aliases: ['nokia'] },
  { canonical: 'Huawei', aliases: ['huawei'] },
  { canonical: 'HP', aliases: ['hp', 'hewlett packard', 'pavilion', 'omen', 'victus', 'envy', 'spectre'] },
  { canonical: 'Dell', aliases: ['dell', 'inspiron', 'xps', 'latitude', 'alienware', 'vostro'] },
  { canonical: 'Lenovo', aliases: ['lenovo', 'ideapad', 'thinkpad', 'loq', 'legion', 'yoga'] },
  { canonical: 'ASUS', aliases: ['asus', 'vivobook', 'zenbook', 'rog', 'tuf'] },
  { canonical: 'Acer', aliases: ['acer', 'aspire', 'predator', 'nitro', 'swift'] },
  { canonical: 'MSI', aliases: ['msi'] },
  { canonical: 'Sony', aliases: ['sony', 'bravia', 'playstation'] },
  { canonical: 'Bose', aliases: ['bose'] },
  { canonical: 'JBL', aliases: ['jbl'] },
  { canonical: 'Sennheiser', aliases: ['sennheiser'] },
  { canonical: 'boAt', aliases: ['boat'] },
  { canonical: 'LG', aliases: ['lg'] },
  { canonical: 'Canon', aliases: ['canon'] },
  { canonical: 'Nikon', aliases: ['nikon'] },
  { canonical: 'Fujifilm', aliases: ['fujifilm'] },
  { canonical: 'Panasonic', aliases: ['panasonic'] },
  { canonical: 'Whirlpool', aliases: ['whirlpool'] },
  { canonical: 'Bosch', aliases: ['bosch'] },
  { canonical: 'Philips', aliases: ['philips'] },
  { canonical: 'Dyson', aliases: ['dyson'] },
  { canonical: 'Microsoft', aliases: ['microsoft', 'surface', 'xbox'] },
  { canonical: 'Nintendo', aliases: ['nintendo', 'switch'] },
];

// Bidirectional model modifiers — presence OR absence MUST match strictly!
const MODEL_MODIFIERS = [
  'pro',
  'max',
  'ultra',
  'plus',
  'lite',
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
  'studio',
  'slim',
];

const COLOR_WORDS = [
  'black', 'white', 'blue', 'silver', 'grey', 'gray', 'gold', 'green',
  'purple', 'violet', 'pink', 'red', 'orange', 'titanium', 'graphite',
  'midnight', 'starlight', 'coral', 'lavender', 'sage', 'teal', 'bronze', 'yellow',
];

const CATEGORY_LABELS: Record<ProductCategoryKey, string> = {
  mobile: 'Mobile Phone',
  laptop: 'Laptop',
  tablet: 'Tablet',
  audio: 'Audio / Headphones',
  camera: 'Camera',
  tv: 'Smart TV',
  smartwatch: 'Smartwatch',
  appliance: 'Home Appliance',
  gaming: 'Gaming Device',
  accessory: 'Accessory',
  electronics: 'Consumer Electronics',
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'new', 'india', 'price', 'buy', 'online',
  '5g', '4g', 'lte', 'phone', 'mobile', 'smartphone', 'laptop', 'notebook',
  'series', 'model', 'under', 'below', 'best', 'cheapest', 'official',
  'gb', 'tb', 'ram', 'ssd', 'rom', 'inch', 'inches', 'in',
]);

const REJECT_TITLE_PATTERNS =
  /\b(list of|comparison|compare|vs\.?|versus|logo|wordmark|icon|diagram|chart|map|flag|screenshot|packaging|retail box|phone case|back cover|mobile cover|flip cover|tempered glass|screen guard|screen protector|charger only|usb cable|skin sticker|processor|chipset|system on chip|soc)\b/i;

export function detectProductCategoryInfo(query: string): { key: ProductCategoryKey; label: string } {
  const q = query.toLowerCase();
  if (/\b(case|cover|charger|adapter|cable|tempered glass|screen guard|protector|skin)\b/.test(q)) {
    return { key: 'accessory', label: CATEGORY_LABELS.accessory };
  }
  if (/\b(headphone|headphones|earphone|earphones|earbud|earbuds|airpods|speaker|soundbar|sony wh|bose|jbl|sennheiser)\b/.test(q)) {
    return { key: 'audio', label: CATEGORY_LABELS.audio };
  }
  if (/\b(playstation|ps5|xbox|nintendo switch|steam deck|console|controller)\b/.test(q)) {
    return { key: 'gaming', label: CATEGORY_LABELS.gaming };
  }
  if (/\b(ipad|tablet|galaxy tab|xiaomi pad|oneplus pad|kindle)\b/.test(q)) {
    return { key: 'tablet', label: CATEGORY_LABELS.tablet };
  }
  if (/\b(laptop|macbook|pavilion|ideapad|inspiron|thinkpad|loq|legion|rog|vivobook|zenbook|omen|victus|envy|spectre|xps|aspire|predator|nitro|notebook|chromebook)\b/.test(q)) {
    return { key: 'laptop', label: CATEGORY_LABELS.laptop };
  }
  if (/\b(camera|dslr|mirrorless|canon eos|nikon|fujifilm|gopro|lumix)\b/.test(q)) {
    return { key: 'camera', label: CATEGORY_LABELS.camera };
  }
  if (/\b(tv|television|oled|qled|bravia|fire tv|smart tv)\b/.test(q)) {
    return { key: 'tv', label: CATEGORY_LABELS.tv };
  }
  if (/\b(watch|smartwatch|apple watch|fitbit|garmin|amazfit)\b/.test(q)) {
    return { key: 'smartwatch', label: CATEGORY_LABELS.smartwatch };
  }
  if (/\b(fridge|refrigerator|washing machine|microwave|air conditioner|\bac\b|geyser|mixer|purifier|vacuum|dyson)\b/.test(q)) {
    return { key: 'appliance', label: CATEGORY_LABELS.appliance };
  }
  if (/\b(phone|mobile|smartphone|iphone|vivo|oppo|samsung|galaxy|oneplus|xiaomi|redmi|poco|realme|pixel|motorola|nothing|iqoo|nokia|honor|huawei)\b/.test(q)) {
    return { key: 'mobile', label: CATEGORY_LABELS.mobile };
  }
  return { key: 'electronics', label: CATEGORY_LABELS.electronics };
}

function detectBrand(text: string): string | null {
  const lower = text.toLowerCase();
  for (const entry of KNOWN_BRANDS) {
    for (const alias of entry.aliases) {
      const esc = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?:^|[^a-z0-9])${esc}(?:[^a-z0-9]|$)`, 'i').test(lower)) {
        return entry.canonical;
      }
    }
  }
  return null;
}

function detectColor(text: string): string {
  const lower = text.toLowerCase();
  for (const c of COLOR_WORDS) {
    if (new RegExp(`\\b${c}\\b`, 'i').test(lower)) {
      return c[0].toUpperCase() + c.slice(1);
    }
  }
  return '';
}

function detectVariantString(text: string): string {
  const parts: string[] = [];
  const ram =
    text.match(/\b(2|3|4|6|8|12|16|18|24|32|36|48|64)\s*GB\s*(?:RAM|DDR\d|LPDDR\dX?)\b/i)?.[1] ||
    text.match(/\b(4|6|8|12|16|24|32)\s*(?:GB)?\s*(?:\/|\+|\s)\s*(64|128|256|512|1024)\s*GB\b/i)?.[1];
  const storageTb = text.match(/\b(1|2|4)\s*TB\b/i)?.[1];
  const storageGb =
    text.match(/\b(?:4|6|8|12|16)\s*(?:GB)?\s*(?:\/|\+|\s)\s*(64|128|256|512|1024)\s*GB\b/i)?.[2] ||
    text.match(/\b(64|128|256|512|1024)\s*GB\s*(?:SSD|NVMe|ROM|Storage)?\b/i)?.[1];
  if (ram) parts.push(`${ram}GB`);
  if (storageTb) parts.push(`${storageTb}TB`);
  else if (storageGb) parts.push(`${storageGb}GB`);
  return parts.join('/');
}

/**
 * Normalizes any product query into a strict, collision-free identity + unique cacheKey.
 * Works dynamically for ALL brands, ALL categories, and future models.
 */
export function parseProductIdentity(rawQuery: string): ParsedProductIdentity {
  const cleaned = rawQuery.replace(/\s+/g, ' ').trim();
  const brand = detectBrand(cleaned);
  const categoryInfo = detectProductCategoryInfo(cleaned);
  const color = detectColor(cleaned);
  const variant = detectVariantString(cleaned);

  // Strip price clauses & color/RAM/storage so exactModel captures the pure brand + model line
  const modelSource = cleaned
    .replace(/\b(?:under|below|less than|within|upto|up to)\s*(?:rs\.?|inr|₹|\$|£)?\s*[\d,]+k?\b/gi, '')
    .replace(/\b\d+\s*(?:gb|tb)\s*(?:ram|ssd|nvme|rom|storage)?\b/gi, '')
    .replace(/\b\d+\s*\/\s*\d+\s*(?:gb|tb)\b/gi, '')
    .replace(new RegExp(`\\b(?:${COLOR_WORDS.join('|')})\\b`, 'gi'), '')
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize "+" -> " plus" and split joined letter+digit series names (e.g. "Reno14" -> "Reno 14")
  // while keeping trailing letter suffixes like "v70e" or "13r" intact!
  const normalizedForTokens = modelSource
    .toLowerCase()
    .replace(/([a-z0-9])\+/g, '$1 plus')
    .replace(/([a-z]{2,})(\d+)/g, '$1 $2')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawTokens = normalizedForTokens.split(/\s+/).filter((t) => t.length >= 1);
  const modelTokens = rawTokens.filter((t) => !STOP_WORDS.has(t) && (t.length >= 2 || /\d/.test(t)));
  const modelNumbers = modelTokens.filter((t) => /\d/.test(t));

  const activeModifiers = MODEL_MODIFIERS.filter((mod) =>
    new RegExp(`(?:^|\\s)${mod}(?:\\s|$)`, 'i').test(normalizedForTokens)
  );

  const exactModel = modelSource || cleaned;
  const cacheKey = [
    (brand || 'generic').toLowerCase(),
    modelTokens.join('-') || exactModel.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    variant.toLowerCase(),
    color.toLowerCase(),
  ].join('|');

  return {
    rawQuery: cleaned,
    brand,
    exactModel,
    modelTokens,
    modelNumbers,
    activeModifiers,
    variant,
    color,
    category: categoryInfo.key,
    categoryLabel: categoryInfo.label,
    cacheKey,
  };
}

/**
 * STRICT Universal Exact-Model Image Verification.
 * Rejects brand mismatches (OPPO vs Vivo), generation mismatches (iPhone 17 vs 16),
 * modifier mismatches (S25 Ultra vs S25 / S25+, V70 vs V70 Pro / V70e), and junk images.
 */
export function verifyExactProductMatch(
  identity: ParsedProductIdentity,
  candidateTitle: string,
  candidateFilename?: string | null
): MatchVerificationResult {
  const combined = `${candidateTitle} ${candidateFilename || ''}`.trim();
  if (!combined) return { matched: false, reason: 'Empty candidate title' };

  // 1) Anti-junk / non-product check
  if (REJECT_TITLE_PATTERNS.test(candidateTitle)) {
    return { matched: false, reason: 'Candidate is a list, logo, accessory, or non-product page' };
  }

  // Normalize "+" -> " plus" and split joined series names (e.g. "Reno14" -> "Reno 14")
  const norm = combined
    .toLowerCase()
    .replace(/\.[^.]+$/, '') // strip file ext
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])\+/g, '$1 plus')
    .replace(/([a-z]{2,})(\d+)/g, '$1 $2')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 2) Brand exclusivity check (OPPO must NEVER match Vivo or Samsung!)
  const candidateBrand = detectBrand(candidateTitle);
  if (identity.brand) {
    const reqAliases =
      KNOWN_BRANDS.find((b) => b.canonical === identity.brand)?.aliases || [identity.brand.toLowerCase()];
    const hasExpectedBrand = reqAliases.some((a) =>
      new RegExp(`(?:^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`, 'i').test(norm)
    );
    if (!hasExpectedBrand) {
      return { matched: false, reason: `Missing required brand "${identity.brand}"` };
    }
    if (candidateBrand && candidateBrand !== identity.brand) {
      // Allow sub-brand relationships like Xiaomi/Redmi/POCO only if user didn't pick the opposite
      return {
        matched: false,
        reason: `Brand mismatch: expected "${identity.brand}", got "${candidateBrand}"`,
      };
    }
  }

  // 3) Every exact model token (including model numbers like "17", "s25", "v70", "14", "15") must exist on word boundary
  for (const tok of identity.modelTokens) {
    // Allow "apple" alias omission when "iphone"/"ipad"/"macbook" already present
    if (tok === 'apple' && /\b(iphone|ipad|macbook|airpods)\b/i.test(norm)) continue;
    const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const exactBoundary = new RegExp(`(?:^|\\s)${esc}(?:\\s|$)`, 'i');
    // For compound tokens like "s25" or "v70" also disallow "s25e" or "v70s"
    if (!exactBoundary.test(norm)) {
      return { matched: false, reason: `Missing exact model token "${tok}"` };
    }
  }

  // 4) Strict BIDIRECTIONAL modifier lock (Pro, Max, Ultra, Plus, Lite, Mini, Neo, FE, SE, Air, Fold, Flip...)
  for (const mod of MODEL_MODIFIERS) {
    const queryHasMod = identity.activeModifiers.includes(mod);
    const candHasMod = new RegExp(`(?:^|\\s)${mod}(?:\\s|$)`, 'i').test(norm);

    if (queryHasMod && !candHasMod) {
      return { matched: false, reason: `Missing required variant modifier "${mod.toUpperCase()}"` };
    }
    if (!queryHasMod && candHasMod) {
      return { matched: false, reason: `Unexpected extra variant modifier "${mod.toUpperCase()}"` };
    }
  }

  // 5) Check attached single-letter model suffixes (e.g., V70 vs V70e, Reno 14 vs Reno 14F, iPhone 16 vs 16e)
  for (const numTok of identity.modelNumbers) {
    const esc = numTok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const suffixRe = new RegExp(`\\b${esc}[a-z]\\b`, 'i');
    const candHasSuffix = suffixRe.test(norm);
    const queryHasSuffix = suffixRe.test(identity.exactModel.toLowerCase());
    if (candHasSuffix && !queryHasSuffix) {
      return { matched: false, reason: `Different model suffix variant for "${numTok}"` };
    }
  }

  // 6) Basic category check for unmistakable cross-category mismatches
  const candCat = detectProductCategoryInfo(candidateTitle);
  if (
    identity.category !== 'electronics' &&
    candCat.key !== 'electronics' &&
    identity.category !== candCat.key &&
    !(identity.category === 'mobile' && candCat.key === 'mobile')
  ) {
    return {
      matched: false,
      reason: `Category mismatch: expected ${identity.categoryLabel}, got ${candCat.label}`,
    };
  }

  return { matched: true, reason: 'Exact brand, model, and variant verified' };
}

const memoryImageCache = new Map<string, VerifiedProductImage>();

function makeUnavailableResult(identity: ParsedProductIdentity, reason: string): VerifiedProductImage {
  return {
    cacheKey: identity.cacheKey,
    brand: identity.brand,
    exactModel: identity.exactModel,
    variant: identity.variant,
    color: identity.color,
    category: identity.category,
    categoryLabel: identity.categoryLabel,
    imageUrl: null,
    imageTitle: null,
    sourceName: null,
    sourcePageUrl: null,
    description: null,
    verificationStatus: 'unavailable',
    statusMessage: reason || 'Verified product image unavailable.',
    verifiedAt: new Date().toISOString(),
  };
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const PRICES_ENDPOINT =
  (import.meta.env.VITE_PRICES_ENDPOINT as string | undefined) ||
  (SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/lifewise-prices` : '');

/**
 * Resolves a strictly verified exact-model product image.
 * Order:
 *  1. Memory / Supabase `product_image_cache` keyed by (brand | exactModel | variant | color)
 *  2. Server-side `lifewise-prices?mode=image&q=...` (authorized official/retailer image when API key exists,
 *     otherwise strict Wikimedia Commons / Wikipedia exact-model check)
 *  3. Clean unavailable result -> UI displays neutral placeholder + "Verified product image unavailable."
 *
 * NEVER returns AI-generated images, unverified URLs, or wrong-model photos.
 */
export async function resolveVerifiedProductImage(rawQuery: string): Promise<VerifiedProductImage> {
  const identity = parseProductIdentity(rawQuery);
  if (identity.modelTokens.length === 0) {
    return makeUnavailableResult(identity, 'Verified product image unavailable.');
  }

  // 1) In-memory exact cache hit
  const memHit = memoryImageCache.get(identity.cacheKey);
  if (memHit) return memHit;

  // 2) Supabase persistent cache hit (exact unique key)
  if (supabase) {
    try {
      const { data } = await supabase
        .from('product_image_cache')
        .select('*')
        .eq('cache_key', identity.cacheKey)
        .maybeSingle();

      if (data) {
        const ageMs = Date.now() - Date.parse(data.verified_at);
        // Cache verified images for 7 days, unavailable misses for 6 hours
        const maxAge = data.verification_status === 'verified' ? 7 * 86400_000 : 6 * 3600_000;
        if (Number.isFinite(ageMs) && ageMs < maxAge) {
          const cached: VerifiedProductImage = {
            cacheKey: data.cache_key,
            brand: data.brand,
            exactModel: data.exact_model,
            variant: data.variant || '',
            color: data.color || '',
            category: identity.category,
            categoryLabel: identity.categoryLabel,
            imageUrl: data.image_url,
            imageTitle: data.image_title,
            sourceName: data.source_name,
            sourcePageUrl: data.source_page_url,
            description: data.description,
            verificationStatus: data.verification_status === 'verified' && data.image_url ? 'verified' : 'unavailable',
            statusMessage:
              data.verification_status === 'verified' && data.image_url
                ? `Verified via ${data.source_name || 'Public Source'}`
                : 'Verified product image unavailable.',
            verifiedAt: data.verified_at,
          };
          memoryImageCache.set(identity.cacheKey, cached);
          return cached;
        }
      }
    } catch {
      // continue to server lookup
    }
  }

  // 3) Server-side exact-model verification endpoint
  if (PRICES_ENDPOINT) {
    try {
      const params = new URLSearchParams({ mode: 'image', q: identity.rawQuery });
      const res = await fetch(`${PRICES_ENDPOINT}?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as {
          verificationStatus?: 'verified' | 'unavailable';
          imageUrl?: string | null;
          imageTitle?: string | null;
          sourceName?: string | null;
          sourcePageUrl?: string | null;
          description?: string | null;
          verifiedAt?: string;
        };

        if (json.verificationStatus === 'verified' && json.imageUrl && /^https:\/\//i.test(json.imageUrl)) {
          // Double-verify on the client against exact identity rules!
          const check = verifyExactProductMatch(identity, json.imageTitle || '', null);
          if (check.matched) {
            const verified: VerifiedProductImage = {
              cacheKey: identity.cacheKey,
              brand: identity.brand,
              exactModel: identity.exactModel,
              variant: identity.variant,
              color: identity.color,
              category: identity.category,
              categoryLabel: identity.categoryLabel,
              imageUrl: json.imageUrl,
              imageTitle: json.imageTitle || null,
              sourceName: json.sourceName || 'Verified Source',
              sourcePageUrl: json.sourcePageUrl || null,
              description: json.description || null,
              verificationStatus: 'verified',
              statusMessage: `Verified via ${json.sourceName || 'Verified Source'}`,
              verifiedAt: json.verifiedAt || new Date().toISOString(),
            };
            memoryImageCache.set(identity.cacheKey, verified);
            return verified;
          }
        }
      }
    } catch {
      // fall through to neutral unavailable placeholder
    }
  }

  const unavailable = makeUnavailableResult(identity, 'Verified product image unavailable.');
  memoryImageCache.set(identity.cacheKey, unavailable);
  return unavailable;
}
