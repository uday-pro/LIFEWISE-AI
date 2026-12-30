import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  BedDouble,
  BookmarkCheck,
  BookmarkPlus,
  Building2,
  Calendar,
  Car,
  Check,
  Clock,
  CloudSun,
  Compass,
  Crown,
  ExternalLink,
  Globe,
  GraduationCap,
  Loader2,
  MapPin,
  Newspaper,
  Plane,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { callLifewiseAI, fetchLiveNews, isNewsConfigured, type NewsArticle } from '../services/aiService';
import { ConfigNoticeBanner } from '../components/ConfigNoticeBanner';

/* ---------------- 9. DAILY INFORMATION CENTER (Real Open-Meteo API) ---------------- */
interface WeatherState {
  city: string;
  temp: number;
  wind: number;
  humidity: number;
  code: number;
}

function weatherLabel(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Foggy / misty';
  if (code <= 67) return 'Rain showers';
  if (code <= 77) return 'Snowfall';
  if (code <= 99) return 'Thunderstorm';
  return 'Variable conditions';
}

const DAILY_FACTS = [
  { title: 'Why the Sky Turns Amber', text: 'At sunrise and sunset, sunlight passes through more atmosphere, scattering shorter blue wavelengths so warm oranges and reds reach your eyes.' },
  { title: 'Memory & Micro-Breaks', text: 'Short 5-minute breaks after 25 minutes of focused reading help your brain consolidate new facts significantly better than non-stop cramming.' },
  { title: 'Hydration & Focus', text: 'Even mild dehydration can reduce alertness and make everyday decisions feel harder — keeping water within arm’s reach builds effortless habits.' },
];

export const DailyInfoTool: React.FC = () => {
  const [cityInput, setCityInput] = useState('Hyderabad');
  const [weather, setWeather] = useState<WeatherState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWeatherByCity = async (city: string) => {
    setLoading(true);
    setError(null);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
      );
      if (!geoRes.ok) throw new Error('Geocoding lookup failed.');
      const geoData = (await geoRes.json()) as { results?: Array<{ name: string; country?: string; latitude: number; longitude: number }> };
      const place = geoData.results?.[0];
      if (!place) {
        setError(`City "${city}" not found. Try another location.`);
        setLoading(false);
        return;
      }

      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`
      );
      if (!wxRes.ok) throw new Error('Weather API request failed.');
      const wxData = (await wxRes.json()) as {
        current?: { temperature_2m: number; relative_humidity_2m: number; weather_code: number; wind_speed_10m: number };
      };
      if (wxData.current) {
        setWeather({
          city: `${place.name}${place.country ? `, ${place.country}` : ''}`,
          temp: Math.round(wxData.current.temperature_2m),
          humidity: Math.round(wxData.current.relative_humidity_2m),
          wind: Math.round(wxData.current.wind_speed_10m),
          code: wxData.current.weather_code,
        });
      }
    } catch {
      setError('Could not fetch live weather right now. Check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeatherByCity('Hyderabad');
  }, []);

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (cityInput.trim()) loadWeatherByCity(cityInput.trim());
        }}
        className="flex gap-2.5"
      >
        <div className="relative flex-1">
          <MapPin className="w-4 h-4 text-orange-300 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Search any city for live weather..."
            className="w-full rounded-xl bg-white/8 border border-white/15 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-orange-300/60"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl px-5 py-2.5 bg-gradient-to-r from-amber-300 to-orange-500 text-[#361202] font-bold text-sm cursor-pointer disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Check'}
        </button>
      </form>

      {error && <p className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{error}</p>}

      {weather && (
        <div className="rounded-3xl bg-gradient-to-br from-orange-500/25 via-amber-500/15 to-transparent border border-orange-300/35 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/25 border border-amber-200/40 flex items-center justify-center">
              <CloudSun className="w-9 h-9 text-amber-200" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-orange-200">Live via Open-Meteo</p>
              <h3 className="text-xl font-extrabold text-white">{weather.city}</h3>
              <p className="text-sm text-white/75">{weatherLabel(weather.code)}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <span className="text-5xl font-extrabold text-white">{weather.temp}°C</span>
            <div className="text-xs text-white/80 space-y-1">
              <p>Humidity: <strong>{weather.humidity}%</strong></p>
              <p>Wind: <strong>{weather.wind} km/h</strong></p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-white/65 flex items-center gap-1.5">
          <Sun className="w-4 h-4 text-amber-300" /> Daily Curiosity &amp; Useful Facts
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DAILY_FACTS.map((fact) => (
            <div key={fact.title} className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-1.5">
              <h4 className="font-bold text-sm text-amber-100">{fact.title}</h4>
              <p className="text-xs text-white/75 leading-relaxed">{fact.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 10. LIVE NEWS CENTER (Real Published RSS + Optional GNews, Strict Freshness) ---------------- */
const NEWS_CATEGORIES = [
  { id: 'breaking', label: 'Breaking (6h)' },
  { id: 'technology', label: 'Technology' },
  { id: 'ai', label: 'AI' },
  { id: 'india', label: 'India' },
  { id: 'world', label: 'World' },
  { id: 'business', label: 'Business' },
  { id: 'science', label: 'Science' },
  { id: 'sports', label: 'Sports' },
  { id: 'entertainment', label: 'Entertainment' },
];

function formatRelativeAge(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatLocalTimestamp(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const LiveNewsTool: React.FC = () => {
  const { language } = useApp();
  const [category, setCategory] = useState('breaking');
  const [query, setQuery] = useState('');
  const [maxAgeHours, setMaxAgeHours] = useState<6 | 24>(6);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [providersUsed, setProvidersUsed] = useState<string[]>([]);
  const [cached, setCached] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Per-article optional AI summary (completely decoupled from real news feed!)
  const [aiSummaries, setAiSummaries] = useState<Record<string, { loading?: boolean; text?: string; error?: string }>>({});

  const loadNews = async (cat: string, opts?: { q?: string; hours?: 6 | 24; refresh?: boolean }) => {
    const windowHours = cat === 'breaking' ? 6 : opts?.hours ?? maxAgeHours;
    setLoading(true);
    setError(null);
    const res = await fetchLiveNews(cat, language, {
      query: opts?.q,
      maxAgeHours: windowHours,
      refresh: opts?.refresh,
    });
    setLoading(false);

    if (res.ok) {
      setArticles(res.articles);
      setFetchedAt(res.fetchedAt || null);
      setProvidersUsed(res.providersUsed || []);
      setCached(Boolean(res.cached));
      if (res.articles.length === 0) {
        setError(null);
      }
    } else {
      setArticles([]);
      setError(res.error || 'News provider is currently unavailable.');
    }
  };

  useEffect(() => {
    const nextHours: 6 | 24 = category === 'breaking' ? 6 : maxAgeHours;
    if (isNewsConfigured) {
      loadNews(category, { q: query, hours: nextHours });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, language]);

  const summarizeArticle = async (art: NewsArticle) => {
    setAiSummaries((prev) => ({ ...prev, [art.url]: { loading: true } }));
    const res = await callLifewiseAI({
      task: 'news-summary',
      language,
      prompt: `Summarize this real news article concisely in 2–3 clear bullet points and briefly explain any technical terms if present. Base your summary strictly on the provided snippet without inventing extra facts.\n\nHeadline: ${art.title}\nPublisher: ${art.source}\nSnippet: ${art.summary || 'No snippet provided by RSS feed; explain what the headline states carefully.'}`,
    });
    if (res.ok && res.text) {
      setAiSummaries((prev) => ({ ...prev, [art.url]: { text: res.text } }));
    } else {
      setAiSummaries((prev) => ({
        ...prev,
        [art.url]: { error: res.error || 'AI summary is temporarily unavailable. Original article link still works.' },
      }));
    }
  };

  return (
    <div className="space-y-5">
      {!isNewsConfigured && (
        <ConfigNoticeBanner
          title="Live News Endpoint Not Configured"
          message="Set VITE_NEWS_ENDPOINT in .env to your deployed lifewise-news Supabase Edge Function."
        />
      )}

      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {NEWS_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setCategory(c.id);
              setMaxAgeHours(c.id === 'breaking' ? 6 : 24);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              category === c.id
                ? 'bg-orange-400 text-[#361202] shadow-[0_0_16px_rgba(251,146,60,0.4)]'
                : 'bg-white/8 text-white/75 hover:bg-white/15'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Search, Freshness Toggle & Refresh */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadNews(category, { q: query, hours: maxAgeHours, refresh: true });
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search verified recent headlines..."
              className="w-full rounded-xl bg-white/8 border border-white/15 pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-orange-300/60"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl px-4 py-2 bg-orange-400 text-[#361202] text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-white/8 p-0.5 border border-white/12">
            {([6, 24] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setMaxAgeHours(h);
                  loadNews(category, { q: query, hours: h });
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                  maxAgeHours === h ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadNews(category, { q: query, hours: maxAgeHours, refresh: true })}
            aria-label="Refresh news feed"
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Live Feed Metadata */}
      {fetchedAt && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60 px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Real published sources: <strong className="text-white/80">{providersUsed.join(', ') || 'RSS'}</strong>
            {cached && ' · cached (<5m, freshness verified)'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Updated {formatLocalTimestamp(fetchedAt)} · Window: last {maxAgeHours}h
          </span>
        </div>
      )}

      {/* Provider Error State */}
      {error && (
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 p-4 text-xs text-rose-100 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((s) => (
            <div key={s} className="rounded-2xl bg-white/6 border border-white/10 p-4 space-y-3 animate-pulse">
              <div className="h-3 w-1/3 rounded bg-white/12" />
              <div className="h-4 w-5/6 rounded bg-white/15" />
              <div className="h-3 w-full rounded bg-white/10" />
              <div className="h-3 w-2/3 rounded bg-white/10" />
            </div>
          ))}
        </div>
      )}

      {/* Real Published Articles */}
      {!loading && articles.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {articles.map((art) => {
            const sumState = aiSummaries[art.url];
            return (
              <article
                key={art.url}
                className="rounded-2xl bg-white/6 hover:bg-white/9 border border-white/12 p-4 flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-2.5">
                  {art.image && (
                    <a href={art.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl aspect-[16/9] bg-black/30">
                      <img
                        src={art.image}
                        alt={art.title}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </a>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-orange-200 truncate max-w-[60%]">{art.source}</span>
                    <span className="text-white/55 inline-flex items-center gap-1" title={formatLocalTimestamp(art.publishedAt)}>
                      <Clock className="w-3 h-3" />
                      {formatRelativeAge(art.publishedAt)} · {formatLocalTimestamp(art.publishedAt)}
                    </span>
                  </div>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block font-bold text-white text-sm leading-snug hover:text-orange-200 transition"
                  >
                    {art.title}
                  </a>
                  {art.summary && <p className="text-xs text-white/70 line-clamp-3 leading-relaxed">{art.summary}</p>}

                  {/* Optional Clearly-Labeled AI Summary */}
                  {sumState?.text && (
                    <div className="rounded-xl bg-orange-500/12 border border-orange-300/30 p-3 text-xs text-orange-50 space-y-1">
                      <p className="font-bold uppercase tracking-wider text-[10px] text-orange-200 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> AI Summary (from article snippet)
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">{sumState.text}</p>
                    </div>
                  )}
                  {sumState?.error && (
                    <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-300/25 rounded-lg px-2.5 py-1.5">
                      {sumState.error}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={sumState?.loading}
                    onClick={() => summarizeArticle(art)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/75 hover:text-orange-200 cursor-pointer disabled:opacity-50"
                  >
                    {sumState?.loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{sumState?.text ? 'Refresh AI Summary' : 'AI Summary'}</span>
                  </button>

                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-300 hover:text-orange-200"
                  >
                    Read original <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Honest Empty State — Never Invents Headlines */}
      {!loading && !error && articles.length === 0 && (
        <div className="rounded-2xl bg-white/4 border border-white/10 p-8 text-center text-sm text-white/60 space-y-2">
          <Newspaper className="w-8 h-8 mx-auto text-orange-300/60" />
          <p className="font-semibold text-white/85">No recent articles available</p>
          <p className="text-xs">
            No verified articles matched the last {maxAgeHours} hours for this filter. Try switching to 24h or another category.
          </p>
        </div>
      )}
    </div>
  );
};

/* ---------------- 11. AI TRAVEL ASSISTANT (Smart Worldwide Autocomplete & Route Planning) ---------------- */
interface PlaceSuggestion {
  id: string;
  city: string;
  region?: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  airportCode?: string;
  displayName: string;
}

// Common airport codes & abbreviations expanded into live geocoding queries
const LOCATION_ALIASES: Record<string, { query: string; code: string }> = {
  vis: { query: 'Visakhapatnam, India', code: 'VTZ' },
  vtz: { query: 'Visakhapatnam, India', code: 'VTZ' },
  vizag: { query: 'Visakhapatnam, India', code: 'VTZ' },
  hyd: { query: 'Hyderabad, India', code: 'HYD' },
  del: { query: 'New Delhi, India', code: 'DEL' },
  bom: { query: 'Mumbai, India', code: 'BOM' },
  mum: { query: 'Mumbai, India', code: 'BOM' },
  blr: { query: 'Bengaluru, India', code: 'BLR' },
  ban: { query: 'Bengaluru, India', code: 'BLR' },
  maa: { query: 'Chennai, India', code: 'MAA' },
  che: { query: 'Chennai, India', code: 'MAA' },
  ccu: { query: 'Kolkata, India', code: 'CCU' },
  kol: { query: 'Kolkata, India', code: 'CCU' },
  vga: { query: 'Vijayawada, India', code: 'VGA' },
  tir: { query: 'Tirupati, India', code: 'TIR' },
  goi: { query: 'Goa, India', code: 'GOI' },
  cok: { query: 'Kochi, India', code: 'COK' },
  jai: { query: 'Jaipur, India', code: 'JAI' },
  amd: { query: 'Ahmedabad, India', code: 'AMD' },
  pnq: { query: 'Pune, India', code: 'PNQ' },
  nyc: { query: 'New York City, United States', code: 'NYC' },
  jfk: { query: 'New York City, United States', code: 'JFK' },
  lax: { query: 'Los Angeles, United States', code: 'LAX' },
  sfo: { query: 'San Francisco, United States', code: 'SFO' },
  ord: { query: 'Chicago, United States', code: 'ORD' },
  lon: { query: 'London, United Kingdom', code: 'LON' },
  lhr: { query: 'London, United Kingdom', code: 'LHR' },
  dxb: { query: 'Dubai, United Arab Emirates', code: 'DXB' },
  auh: { query: 'Abu Dhabi, United Arab Emirates', code: 'AUH' },
  doh: { query: 'Doha, Qatar', code: 'DOH' },
  sin: { query: 'Singapore', code: 'SIN' },
  bkk: { query: 'Bangkok, Thailand', code: 'BKK' },
  kul: { query: 'Kuala Lumpur, Malaysia', code: 'KUL' },
  tyo: { query: 'Tokyo, Japan', code: 'TYO' },
  hnd: { query: 'Tokyo, Japan', code: 'HND' },
  nrt: { query: 'Tokyo, Japan', code: 'NRT' },
  par: { query: 'Paris, France', code: 'PAR' },
  cdg: { query: 'Paris, France', code: 'CDG' },
  fra: { query: 'Frankfurt, Germany', code: 'FRA' },
  ams: { query: 'Amsterdam, Netherlands', code: 'AMS' },
  syd: { query: 'Sydney, Australia', code: 'SYD' },
  mel: { query: 'Melbourne, Australia', code: 'MEL' },
  yyz: { query: 'Toronto, Canada', code: 'YYZ' },
  rom: { query: 'Rome, Italy', code: 'ROM' },
  bcn: { query: 'Barcelona, Spain', code: 'BCN' },
  ist: { query: 'Istanbul, Turkey', code: 'IST' },
};

function countryCodeToFlag(code?: string): string {
  if (!code || code.length !== 2) return '🌍';
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌍';
  return String.fromCodePoint(127397 + upper.charCodeAt(0), 127397 + upper.charCodeAt(1));
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function searchWorldwidePlaces(rawQuery: string, signal: AbortSignal): Promise<PlaceSuggestion[]> {
  const q = rawQuery.trim();
  if (q.length < 2) return [];

  const lower = q.toLowerCase();
  const exactAlias = LOCATION_ALIASES[lower];
  const prefixMatches = Object.entries(LOCATION_ALIASES)
    .filter(([k]) => k.startsWith(lower) && k !== lower)
    .slice(0, 2);

  const searchTerms = Array.from(
    new Set([
      exactAlias?.query,
      ...prefixMatches.map(([, v]) => v.query),
      q,
    ].filter((s): s is string => Boolean(s)))
  );

  const primaryQuery = searchTerms[0];
  const codeForPrimary = exactAlias?.code;

  // Query BOTH Open-Meteo Geocoding & Photon (OpenStreetMap fuzzy autocomplete) in parallel
  const [omRes, photonRes] = await Promise.allSettled([
    fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        primaryQuery.split(',')[0].trim()
      )}&count=8&language=en&format=json`,
      { signal }
    ).then(async (r) => {
      if (!r.ok) return [] as PlaceSuggestion[];
      const data = (await r.json()) as {
        results?: Array<{
          id: number;
          name: string;
          admin1?: string;
          country?: string;
          country_code?: string;
          latitude: number;
          longitude: number;
        }>;
      };
      return (data.results || []).map((item) => {
        const region = item.admin1 && item.admin1 !== item.name ? item.admin1 : undefined;
        const country = item.country || '';
        const cc = (item.country_code || '').toUpperCase();
        return {
          id: `om-${item.id}`,
          city: item.name,
          region,
          country,
          countryCode: cc,
          lat: item.latitude,
          lon: item.longitude,
          airportCode:
            codeForPrimary &&
            item.name.toLowerCase().includes(primaryQuery.split(',')[0].trim().toLowerCase())
              ? codeForPrimary
              : undefined,
          displayName: [item.name, region, country].filter(Boolean).join(', '),
        };
      });
    }),
    fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(primaryQuery)}&limit=8&lang=en`,
      { signal }
    ).then(async (r) => {
      if (!r.ok) return [] as PlaceSuggestion[];
      const data = (await r.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            osm_id?: number;
            name?: string;
            city?: string;
            state?: string;
            country?: string;
            countrycode?: string;
            type?: string;
          };
        }>;
      };
      return (data.features || [])
        .filter((f) => f.geometry?.coordinates && (f.properties?.name || f.properties?.city))
        .map((f, idx) => {
          const p = f.properties || {};
          const [lon, lat] = f.geometry!.coordinates!;
          const city = p.name || p.city || '';
          const region = p.state && p.state !== city ? p.state : undefined;
          const country = p.country || '';
          const cc = (p.countrycode || '').toUpperCase();
          return {
            id: `ph-${p.osm_id || idx}-${lat.toFixed(2)}`,
            city,
            region,
            country,
            countryCode: cc,
            lat,
            lon,
            airportCode:
              codeForPrimary && city.toLowerCase().includes(primaryQuery.split(',')[0].trim().toLowerCase())
                ? codeForPrimary
                : undefined,
            displayName: [city, region, country].filter(Boolean).join(', '),
          };
        });
    }),
  ]);

  const combined: PlaceSuggestion[] = [];
  if (omRes.status === 'fulfilled') combined.push(...omRes.value);
  if (photonRes.status === 'fulfilled') combined.push(...photonRes.value);

  // Deduplicate by normalized city + country
  const seen = new Set<string>();
  const deduped = combined.filter((p) => {
    const key = `${p.city.toLowerCase()}|${p.countryCode || p.country.toLowerCase()}`;
    if (!p.city || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort alias exact matches first
  return deduped
    .sort((a, b) => Number(Boolean(b.airportCode)) - Number(Boolean(a.airportCode)))
    .slice(0, 7);
}

interface LocationAutocompleteProps {
  label: string;
  placeholder: string;
  value: string;
  selectedPlace: PlaceSuggestion | null;
  onInputChange: (val: string) => void;
  onSelect: (place: PlaceSuggestion) => void;
  onClear: () => void;
}

const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  label,
  placeholder,
  value,
  selectedPlace,
  onInputChange,
  onSelect,
  onClear,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live worldwide geocoding (never auto-selects!)
  useEffect(() => {
    if (!open || value.trim().length < 2) {
      setSuggestions([]);
      setLoading(false);
      setFetchError(null);
      return;
    }
    if (selectedPlace && value === selectedPlace.displayName) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const results = await searchWorldwidePlaces(value, controller.signal);
        setSuggestions(results);
        setActiveIndex(-1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setFetchError('Unable to fetch location suggestions right now.');
          setSuggestions([]);
        }
      } finally {
        setLoading(false);
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open, selectedPlace]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      onSelect(chosen);
      setOpen(false);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-1">
      <label className="text-xs font-medium text-white/75 flex items-center justify-between gap-2">
        <span>{label}</span>
        {selectedPlace && (
          <span className="text-[10px] text-emerald-300 font-semibold">
            {countryCodeToFlag(selectedPlace.countryCode)} Selected
          </span>
        )}
      </label>

      <div className="relative">
        <MapPin className="w-4 h-4 text-orange-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onInputChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-xl bg-white/8 border border-white/15 pl-9 pr-9 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-orange-300/70"
        />
        {loading ? (
          <Loader2 className="w-4 h-4 text-orange-300 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              onClear();
              setSuggestions([]);
            }}
            aria-label={`Clear ${label}`}
            className="p-1 text-white/45 hover:text-white absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {/* Live Worldwide Suggestions Dropdown */}
      {open && value.trim().length >= 2 && !(selectedPlace && value === selectedPlace.displayName) && (
        <ul
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto rounded-2xl lw-glass-dark border border-orange-200/25 p-1.5 shadow-2xl space-y-0.5"
        >
          {loading && suggestions.length === 0 && (
            <li className="px-3 py-2.5 text-xs text-white/60 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-300" />
              Searching worldwide locations...
            </li>
          )}

          {!loading && fetchError && (
            <li className="px-3 py-2.5 text-xs text-rose-200">{fetchError}</li>
          )}

          {!loading && !fetchError && suggestions.length === 0 && (
            <li className="px-3 py-2.5 text-xs text-white/55">
              No matching locations found. Try a city name, country, or airport code (e.g. HYD, NYC, LON).
            </li>
          )}

          {suggestions.map((place, idx) => (
            <li key={place.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(place);
                  setOpen(false);
                }}
                className={`w-full text-left rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 transition cursor-pointer ${
                  idx === activeIndex ? 'bg-orange-400/25 text-white' : 'hover:bg-white/10 text-white/90'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-lg leading-none shrink-0" aria-hidden="true">
                    {countryCodeToFlag(place.countryCode)}
                  </span>
                  <MapPin className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{place.city}</p>
                    <p className="text-[11px] text-white/60 truncate">
                      {[place.region, place.country].filter(Boolean).join(', ')}
                    </p>
                  </div>
                </div>
                {place.airportCode && (
                  <span className="shrink-0 rounded-md bg-orange-400/20 border border-orange-300/35 px-1.5 py-0.5 text-[10px] font-bold text-orange-200">
                    {place.airportCode}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

type TravelMode = 'car' | 'cab' | 'train' | 'plane';

const TRAVEL_MODES: Array<{ id: TravelMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'car', label: 'Car', icon: Car },
  { id: 'cab', label: 'Cab', icon: Car },
  { id: 'train', label: 'Train', icon: TrainFront },
  { id: 'plane', label: 'Aeroplane', icon: Plane },
];

const DESTINATIONS: Array<{ name: string; vibe: string; avgPerDay: number; place: PlaceSuggestion }> = [
  {
    name: 'Jaipur, India',
    vibe: 'Palaces & Culture',
    avgPerDay: 3500,
    place: { id: 'preset-jai', city: 'Jaipur', region: 'Rajasthan', country: 'India', countryCode: 'IN', lat: 26.9124, lon: 75.7873, airportCode: 'JAI', displayName: 'Jaipur, Rajasthan, India' },
  },
  {
    name: 'Munnar, Kerala',
    vibe: 'Tea Hills & Calm',
    avgPerDay: 3200,
    place: { id: 'preset-mun', city: 'Munnar', region: 'Kerala', country: 'India', countryCode: 'IN', lat: 10.0889, lon: 77.0595, displayName: 'Munnar, Kerala, India' },
  },
  {
    name: 'Araku Valley',
    vibe: 'Coffee & Waterfalls',
    avgPerDay: 2400,
    place: { id: 'preset-ara', city: 'Araku Valley', region: 'Andhra Pradesh', country: 'India', countryCode: 'IN', lat: 18.3273, lon: 82.8775, displayName: 'Araku Valley, Andhra Pradesh, India' },
  },
  {
    name: 'Kyoto, Japan',
    vibe: 'Temples & Autumn',
    avgPerDay: 9500,
    place: { id: 'preset-kyo', city: 'Kyoto', region: 'Kyoto Prefecture', country: 'Japan', countryCode: 'JP', lat: 35.0116, lon: 135.7681, displayName: 'Kyoto, Kyoto Prefecture, Japan' },
  },
];

type StayTier = 'normal' | 'premium' | 'luxury';

interface StayPlanConfig {
  id: StayTier;
  name: string;
  subtitle: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
  domesticNightlyMin: number;
  domesticNightlyMax: number;
  intlNightlyMin: number;
  intlNightlyMax: number;
  foodPerPersonDayDom: number;
  foodPerPersonDayIntl: number;
  localPerDayDom: number;
  localPerDayIntl: number;
  activityPerPersonDayDom: number;
  activityPerPersonDayIntl: number;
}

const STAY_TIERS: StayPlanConfig[] = [
  {
    id: 'normal',
    name: 'Normal Stay',
    subtitle: 'Budget-friendly, clean & comfortable',
    highlights: ['Clean standard rooms', 'Basic necessary facilities', 'Best value for strict budgets'],
    icon: BedDouble,
    domesticNightlyMin: 1400,
    domesticNightlyMax: 2800,
    intlNightlyMin: 4500,
    intlNightlyMax: 8000,
    foodPerPersonDayDom: 550,
    foodPerPersonDayIntl: 1800,
    localPerDayDom: 350,
    localPerDayIntl: 1100,
    activityPerPersonDayDom: 350,
    activityPerPersonDayIntl: 1200,
  },
  {
    id: 'premium',
    name: 'Premium Stay',
    subtitle: 'Mid-range & premium comfort',
    highlights: ['Upgraded room quality', 'Breakfast & modern amenities', 'Balanced comfort & cost'],
    icon: Building2,
    domesticNightlyMin: 3500,
    domesticNightlyMax: 6500,
    intlNightlyMin: 9500,
    intlNightlyMax: 16000,
    foodPerPersonDayDom: 1100,
    foodPerPersonDayIntl: 3200,
    localPerDayDom: 750,
    localPerDayIntl: 2000,
    activityPerPersonDayDom: 800,
    activityPerPersonDayIntl: 2400,
  },
  {
    id: 'luxury',
    name: 'Luxury Stay',
    subtitle: 'Five-star hotels & luxury resorts',
    highlights: ['Suites & flagship resorts', 'Pool, spa & concierge services', 'Selected only when requested'],
    icon: Crown,
    domesticNightlyMin: 10000,
    domesticNightlyMax: 22000,
    intlNightlyMin: 24000,
    intlNightlyMax: 48000,
    foodPerPersonDayDom: 2600,
    foodPerPersonDayIntl: 6200,
    localPerDayDom: 1800,
    localPerDayIntl: 4200,
    activityPerPersonDayDom: 2000,
    activityPerPersonDayIntl: 4800,
  },
];

interface ItemizedBudget {
  tier: StayPlanConfig;
  nightlyRatePerRoom: number;
  nightlyMin: number;
  nightlyMax: number;
  accommodation: number;
  transport: number;
  food: number;
  localTransport: number;
  activities: number;
  other: number;
  total: number;
  perPerson: number;
}

function computePlanBudget(params: {
  tier: StayPlanConfig;
  isInternational: boolean;
  nights: number;
  rooms: number;
  travelers: number;
  transportTotal: number;
}): ItemizedBudget {
  const { tier, isInternational, nights, rooms, travelers, transportTotal } = params;
  const days = Math.max(1, nights + 1);
  const nightlyMin = isInternational ? tier.intlNightlyMin : tier.domesticNightlyMin;
  const nightlyMax = isInternational ? tier.intlNightlyMax : tier.domesticNightlyMax;
  // Use lower-midpoint for honest, conservative estimates
  const nightlyRatePerRoom = Math.round(nightlyMin + (nightlyMax - nightlyMin) * 0.42);

  const accommodation = Math.round(nightlyRatePerRoom * Math.max(1, rooms) * Math.max(1, nights));
  const foodRate = isInternational ? tier.foodPerPersonDayIntl : tier.foodPerPersonDayDom;
  const localRate = isInternational ? tier.localPerDayIntl : tier.localPerDayDom;
  const activityRate = isInternational ? tier.activityPerPersonDayIntl : tier.activityPerPersonDayDom;

  const food = Math.round(foodRate * Math.max(1, travelers) * days);
  const groupFactor = Math.max(1, Math.ceil(travelers / 4));
  const localTransport = Math.round(localRate * groupFactor * days);
  const activities = Math.round(activityRate * Math.max(1, travelers) * Math.max(1, nights));
  const other = Math.round((accommodation + food + localTransport + activities) * 0.08);
  const total = accommodation + transportTotal + food + localTransport + activities + other;
  const perPerson = Math.round(total / Math.max(1, travelers));

  return {
    tier,
    nightlyRatePerRoom,
    nightlyMin,
    nightlyMax,
    accommodation,
    transport: transportTotal,
    food,
    localTransport,
    activities,
    other,
    total,
    perPerson,
  };
}

export const TravelTool: React.FC = () => {
  const { language, addLibraryItem, routeContext, clearRouteContext, t } = useApp();

  // Starting Location & Destination with exact coordinates
  const [originText, setOriginText] = useState('');
  const [originPlace, setOriginPlace] = useState<PlaceSuggestion | null>(null);
  const [destText, setDestText] = useState('Jaipur, Rajasthan, India');
  const [destPlace, setDestPlace] = useState<PlaceSuggestion | null>(DESTINATIONS[0].place);

  const todayISO = new Date().toISOString().slice(0, 10);
  const defaultReturn = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState(defaultReturn);
  const [nights, setNights] = useState(3);
  const [travelers, setTravelers] = useState(2);
  const [rooms, setRooms] = useState(1);
  const [travelMode, setTravelMode] = useState<TravelMode>('train');
  // IMPORTANT: Always defaults to Normal Stay — NEVER silently assumes Luxury!
  const [selectedStay, setSelectedStay] = useState<StayTier>('normal');
  const [minBudgetInput, setMinBudgetInput] = useState('');
  const [maxBudgetInput, setMaxBudgetInput] = useState('');
  const [aiPlan, setAiPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handledTravelRouteTsRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      routeContext?.toolId === 'travel' &&
      routeContext.initialText &&
      handledTravelRouteTsRef.current !== routeContext.timestamp
    ) {
      handledTravelRouteTsRef.current = routeContext.timestamp;
      const text = routeContext.initialText.trim();
      const shouldSubmit = Boolean(routeContext.autoSubmit);
      const fromToMatch = text.match(/from\s+([^,]+?)\s+to\s+([^,.!?]+)/i);
      const toOnlyMatch = text.match(/(?:trip|travel)\s+to\s+([^,.!?]+)/i);
      let nextOrigin = originText;
      let nextDest = destText;

      if (fromToMatch) {
        nextOrigin = fromToMatch[1].trim();
        nextDest = fromToMatch[2].trim();
        setOriginText(nextOrigin);
        setOriginPlace(null);
        setDestText(nextDest);
        setDestPlace(null);
      } else if (toOnlyMatch) {
        nextDest = toOnlyMatch[1].trim();
        setDestText(nextDest);
        setDestPlace(null);
      } else {
        nextDest = text.slice(0, 80);
        setDestText(nextDest);
        setDestPlace(null);
      }
      clearRouteContext();

      if (shouldSubmit && nextDest) {
        setLoading(true);
        setError(null);
        callLifewiseAI({
          task: 'travel',
          systemInstruction:
            'You are the LIFEWISE AI Travel Planner. Respect the user’s Normal Stay preference unless Luxury is explicitly requested. Never invent live hotel prices or booking URLs.',
          prompt: `Create a practical ${nights + 1}-day / ${nights}-night Normal Stay travel itinerary (${startDate} to ${endDate}) for ${travelers} traveler(s) (${rooms} room(s)) from ${nextOrigin || 'not specified'} to ${nextDest}. Include morning/afternoon/evening highlights, transport tips, and estimated INR budget breakdown.`,
          language,
        }).then((res) => {
          setLoading(false);
          if (res.ok && res.text) setAiPlan(res.text);
          else setError(res.error || 'AI travel planning requires VITE_AI_ENDPOINT.');
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeContext, clearRouteContext]);

  // Keep nights synced with date range
  useEffect(() => {
    const s = Date.parse(startDate);
    const e = Date.parse(endDate);
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      const diff = Math.max(1, Math.min(29, Math.round((e - s) / 86400000)));
      setNights(diff);
    }
  }, [startDate, endDate]);

  // Real Haversine route distance & international detection from exact coordinates
  const routeInfo = React.useMemo(() => {
    if (!originPlace || !destPlace) return null;
    const distanceKm = Math.round(haversineKm(originPlace.lat, originPlace.lon, destPlace.lat, destPlace.lon));
    const isInternational = Boolean(
      originPlace.countryCode &&
        destPlace.countryCode &&
        originPlace.countryCode !== destPlace.countryCode
    );
    const estRoundTripPerPerson = (() => {
      if (travelMode === 'plane') {
        return Math.round(Math.max(isInternational ? 18000 : 4800, distanceKm * (isInternational ? 9.5 : 7.5)));
      }
      if (travelMode === 'train') {
        return Math.round(Math.max(600, distanceKm * 2.1));
      }
      if (travelMode === 'cab') {
        const carsNeeded = Math.max(1, Math.ceil(travelers / 4));
        return Math.round((Math.max(1600, distanceKm * 22) * carsNeeded) / Math.max(1, travelers));
      }
      const carsNeeded = Math.max(1, Math.ceil(travelers / 5));
      return Math.round((Math.max(700, distanceKm * 12) * carsNeeded) / Math.max(1, travelers));
    })();
    return {
      distanceKm,
      distanceMi: Math.round(distanceKm * 0.621371),
      isInternational,
      estRoundTripPerPerson,
    };
  }, [originPlace, destPlace, travelMode, travelers]);

  const isInternationalTrip = Boolean(
    routeInfo?.isInternational || (destPlace && destPlace.countryCode && destPlace.countryCode !== 'IN')
  );
  const transportTotal = routeInfo ? routeInfo.estRoundTripPerPerson * travelers : 0;

  // Compute all 3 comparison plans (Normal / Premium / Luxury)
  const allPlans = React.useMemo(() => {
    return STAY_TIERS.map((tierCfg) =>
      computePlanBudget({
        tier: tierCfg,
        isInternational: isInternationalTrip,
        nights,
        rooms,
        travelers,
        transportTotal,
      })
    );
  }, [isInternationalTrip, nights, rooms, travelers, transportTotal]);

  const activeBudget = allPlans.find((p) => p.tier.id === selectedStay) || allPlans[0];
  const minBudget = Number(minBudgetInput) > 0 ? Number(minBudgetInput) : null;
  const maxBudget = Number(maxBudgetInput) > 0 ? Number(maxBudgetInput) : null;
  const isOverMaxBudget = maxBudget !== null && activeBudget.total > maxBudget;
  const budgetOverBy = maxBudget !== null ? Math.max(0, activeBudget.total - maxBudget) : 0;

  // Actionable cost-saving suggestions whenever selected plan exceeds user's max budget
  const savingSuggestions = React.useMemo(() => {
    if (!isOverMaxBudget || maxBudget === null) return [] as string[];
    const tips: string[] = [];
    const normalPlan = allPlans[0];
    const premiumPlan = allPlans[1];
    if (selectedStay === 'luxury' && premiumPlan.total < activeBudget.total) {
      tips.push(
        `Switch to Premium Stay to save ~₹${(activeBudget.total - premiumPlan.total).toLocaleString('en-IN')}.`
      );
    }
    if (selectedStay !== 'normal' && normalPlan.total < activeBudget.total) {
      tips.push(
        `Switch to Normal Stay to save ~₹${(activeBudget.total - normalPlan.total).toLocaleString('en-IN')} (${normalPlan.total <= maxBudget ? 'fits inside your max budget!' : 'closest affordable option'}).`
      );
    }
    if (!isInternationalTrip && travelMode === 'plane' && routeInfo) {
      const trainPerPerson = Math.round(Math.max(600, routeInfo.distanceKm * 2.1));
      const trainSavings = Math.max(0, transportTotal - trainPerPerson * travelers);
      if (trainSavings > 0) {
        tips.push(`Take a Train instead of Aeroplane to save ~₹${trainSavings.toLocaleString('en-IN')} on transport.`);
      }
    }
    if (!isInternationalTrip && travelMode === 'cab' && routeInfo) {
      tips.push('Consider Train or self-drive Car instead of private Cab to reduce round-trip fares.');
    }
    if (rooms > Math.max(1, Math.ceil(travelers / 3))) {
      tips.push(
        `Sharing fewer rooms (e.g. ${Math.max(1, Math.ceil(travelers / 3))} room(s) instead of ${rooms}) saves ~₹${(
          activeBudget.nightlyRatePerRoom * nights
        ).toLocaleString('en-IN')} per room reduced.`
      );
    }
    if (nights > 1) {
      tips.push('Shortening the trip by 1 night lowers hotel, food, and local transport costs noticeably.');
    }
    tips.push('Prioritize free landmarks, public transit, and local eateries to stay within your limit.');
    return tips;
  }, [isOverMaxBudget, maxBudget, allPlans, selectedStay, isInternationalTrip, travelMode, routeInfo, transportTotal, travelers, rooms, activeBudget, nights]);

  const swapLocations = () => {
    setOriginText(destText);
    setOriginPlace(destPlace);
    setDestText(originText);
    setDestPlace(originPlace);
  };

  const days = nights + 1;

  const generateItinerary = async () => {
    const destLabel = destPlace?.displayName || destText.trim();
    if (!destLabel) {
      setError('Please select or enter a destination first.');
      return;
    }
    const originLabel = originPlace?.displayName || originText.trim() || 'Not specified';
    setLoading(true);
    setError(null);

    const budgetRule =
      maxBudget !== null
        ? `STRICT USER MAXIMUM BUDGET: ₹${maxBudget.toLocaleString('en-IN')}${
            minBudget !== null ? ` (Min: ₹${minBudget.toLocaleString('en-IN')})` : ''
          }. DO NOT recommend luxury hotels or options that exceed ₹${maxBudget.toLocaleString('en-IN')}. If the estimated total (₹${activeBudget.total.toLocaleString('en-IN')}) exceeds the maximum budget, prioritize affordable stays, cheaper transport, and clearly explain any unavoidable budget limitations.`
        : minBudget !== null
        ? `Target minimum budget: ₹${minBudget.toLocaleString('en-IN')}.`
        : 'Respect the chosen accommodation tier strictly — never upgrade to luxury unless Luxury Stay is selected.';

    const routeMeta = routeInfo
      ? `Route: ${originLabel} (${originPlace?.lat.toFixed(3)}, ${originPlace?.lon.toFixed(3)}) → ${destLabel} (${destPlace?.lat.toFixed(3)}, ${destPlace?.lon.toFixed(3)}), approx. ${routeInfo.distanceKm} km (${isInternationalTrip ? 'International' : 'Domestic'}).`
      : `Starting from: ${originLabel}. Journey type: ${isInternationalTrip ? 'International' : 'Domestic'}.`;

    const res = await callLifewiseAI({
      task: 'travel',
      systemInstruction:
        'You are the LIFEWISE AI Travel Planner. Strictly respect the user’s selected accommodation tier (Normal Stay / Premium Stay / Luxury Stay) and maximum budget. Never recommend five-star luxury hotels when Normal Stay or a strict budget is requested. Never fabricate exact live hotel prices, availability, or booking URLs — clearly mark suggested price ranges as estimates.',
      prompt: `Create a practical ${days}-day / ${nights}-night travel itinerary (${startDate} to ${endDate}) for ${travelers} traveler(s) requiring ${rooms} room(s) visiting ${destLabel}.
${routeMeta}
Preferred travel mode: ${travelMode}.
Selected accommodation tier: ${activeBudget.tier.name} (${activeBudget.tier.subtitle}).
${budgetRule}

Reference estimated breakdown (INR, NOT live quotes):
- Accommodation (${rooms} room(s) × ${nights} night(s)): ₹${activeBudget.accommodation.toLocaleString('en-IN')}
- Intercity Transport (${travelMode}): ${routeInfo ? `₹${activeBudget.transport.toLocaleString('en-IN')}` : 'Origin not selected — estimate realistically'}
- Food: ₹${activeBudget.food.toLocaleString('en-IN')}
- Local transport: ₹${activeBudget.localTransport.toLocaleString('en-IN')}
- Sightseeing & activities: ₹${activeBudget.activities.toLocaleString('en-IN')}
- Other / misc: ₹${activeBudget.other.toLocaleString('en-IN')}
- Estimated total: ₹${activeBudget.total.toLocaleString('en-IN')} (₹${activeBudget.perPerson.toLocaleString('en-IN')} per person)

Provide:
1. Suggested hotel areas/types matching "${activeBudget.tier.name}" (label prices as estimates, do not invent live availability).
2. Day-by-day morning/afternoon/evening itinerary.
3. Practical local food & transport tips suited to the budget.
4. Honest cost-saving advice if close to or above the maximum budget.`,
      language,
    });
    setLoading(false);
    if (res.ok && res.text) setAiPlan(res.text);
    else setError(res.error || 'AI travel planning requires VITE_AI_ENDPOINT.');
  };

  return (
    <div className="space-y-5">
      {/* Quick Featured Destinations */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {DESTINATIONS.map((d) => (
          <button
            key={d.name}
            type="button"
            onClick={() => {
              setDestText(d.place.displayName);
              setDestPlace(d.place);
            }}
            className={`rounded-2xl p-3.5 text-left border transition cursor-pointer ${
              destPlace?.id === d.place.id
                ? 'bg-orange-400/22 border-orange-300/60 text-white'
                : 'bg-white/6 border-white/12 text-white/80 hover:bg-white/10'
            }`}
          >
            <p className="font-bold text-sm flex items-center gap-1.5">
              <span>{countryCodeToFlag(d.place.countryCode)}</span>
              <span className="truncate">{d.name}</span>
            </p>
            <p className="text-[11px] text-orange-200/80 mt-0.5">{d.vibe}</p>
          </button>
        ))}
      </div>

      {/* Worldwide Origin & Destination Autocomplete Row */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
        <LocationAutocomplete
          label="Starting Location"
          placeholder="City or airport code (e.g., HYD, VIS, NYC, LON)..."
          value={originText}
          selectedPlace={originPlace}
          onInputChange={(val) => {
            setOriginText(val);
            if (originPlace && val !== originPlace.displayName) setOriginPlace(null);
          }}
          onSelect={(place) => {
            setOriginPlace(place);
            setOriginText(place.displayName);
          }}
          onClear={() => {
            setOriginText('');
            setOriginPlace(null);
          }}
        />

        <button
          type="button"
          onClick={swapLocations}
          aria-label="Swap starting location and destination"
          title="Swap locations"
          className="h-10 w-10 mx-auto rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-orange-200 cursor-pointer transition"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <LocationAutocomplete
          label="Destination"
          placeholder="City or airport code (e.g., DEL, DXB, SIN, Tokyo)..."
          value={destText}
          selectedPlace={destPlace}
          onInputChange={(val) => {
            setDestText(val);
            if (destPlace && val !== destPlace.displayName) setDestPlace(null);
          }}
          onSelect={(place) => {
            setDestPlace(place);
            setDestText(place.displayName);
          }}
          onClear={() => {
            setDestText('');
            setDestPlace(null);
          }}
        />
      </div>

      {/* Calculated Coordinate Route Summary */}
      {routeInfo && originPlace && destPlace && (
        <div className="rounded-2xl bg-white/6 border border-orange-300/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-white">
            <Globe className="w-4 h-4 text-orange-300 shrink-0" />
            <span className="font-bold">
              {countryCodeToFlag(originPlace.countryCode)} {originPlace.city} → {countryCodeToFlag(destPlace.countryCode)} {destPlace.city}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                routeInfo.isInternational
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-300/35'
                  : 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/35'
              }`}
            >
              {routeInfo.isInternational ? 'International' : 'Domestic'}
            </span>
          </div>
          <div className="text-white/75 flex items-center gap-3">
            <span>
              Distance: <strong className="text-white">{routeInfo.distanceKm.toLocaleString()} km</strong> ({routeInfo.distanceMi.toLocaleString()} mi)
            </span>
            {routeInfo.isInternational && travelMode !== 'plane' && (
              <span className="text-amber-200 font-semibold">Aeroplane recommended</span>
            )}
          </div>
        </div>
      )}

      {/* Travel Mode Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-white/65 mr-1">Travel Mode:</span>
        {TRAVEL_MODES.map((m) => {
          const Icon = m.icon;
          const active = travelMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setTravelMode(m.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-orange-400 text-[#361202] border-orange-200'
                  : 'bg-white/6 text-white/80 border-white/12 hover:bg-white/12'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Trip Controls: Dates, Nights, Travelers, Rooms */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <label className="text-xs text-white/70 space-y-1">
          <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> Start Date</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs text-white/70 space-y-1">
          <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> Return Date</span>
          <input
            type="date"
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs text-white/70 space-y-1">
          <span>Nights</span>
          <input
            type="number"
            min={1}
            max={29}
            value={nights}
            onChange={(e) => setNights(Math.max(1, Math.min(29, Number(e.target.value) || 1)))}
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs text-white/70 space-y-1">
          <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> Travelers</span>
          <input
            type="number"
            min={1}
            max={12}
            value={travelers}
            onChange={(e) => setTravelers(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs text-white/70 space-y-1">
          <span className="inline-flex items-center gap-1"><BedDouble className="w-3 h-3" /> Rooms</span>
          <input
            type="number"
            min={1}
            max={6}
            value={rooms}
            onChange={(e) => setRooms(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </label>
      </div>

      {/* Min / Max User Budget Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs text-white/70 space-y-1">
          <span>Minimum Budget (₹, optional)</span>
          <input
            type="number"
            min={0}
            step={500}
            value={minBudgetInput}
            onChange={(e) => setMinBudgetInput(e.target.value)}
            placeholder="e.g., 10000"
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-orange-300/60"
          />
        </label>
        <label className="text-xs text-white/70 space-y-1">
          <span>Maximum Budget (₹, optional — AI strictly respects this)</span>
          <input
            type="number"
            min={0}
            step={500}
            value={maxBudgetInput}
            onChange={(e) => setMaxBudgetInput(e.target.value)}
            placeholder="e.g., 30000"
            className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-orange-300/60"
          />
        </label>
      </div>

      {/* Step 1: Three Selectable Accommodation Cards */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-200/90">
            Choose Your Preferred Stay
          </p>
          <span className="text-[11px] text-white/50">
            Estimated nightly ranges per room · live hotel booking prices not connected
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {STAY_TIERS.map((tierCfg) => {
            const Icon = tierCfg.icon;
            const active = selectedStay === tierCfg.id;
            const nMin = isInternationalTrip ? tierCfg.intlNightlyMin : tierCfg.domesticNightlyMin;
            const nMax = isInternationalTrip ? tierCfg.intlNightlyMax : tierCfg.domesticNightlyMax;
            return (
              <button
                key={tierCfg.id}
                type="button"
                onClick={() => setSelectedStay(tierCfg.id)}
                className={`rounded-2xl p-4 text-left border transition flex flex-col justify-between gap-3 cursor-pointer ${
                  active
                    ? tierCfg.id === 'luxury'
                      ? 'bg-amber-400/18 border-amber-300/75 shadow-[0_0_24px_rgba(251,191,36,0.25)]'
                      : tierCfg.id === 'premium'
                      ? 'bg-orange-400/20 border-orange-300/75 shadow-[0_0_24px_rgba(251,146,60,0.25)]'
                      : 'bg-emerald-500/18 border-emerald-300/75 shadow-[0_0_24px_rgba(52,211,153,0.22)]'
                    : 'bg-white/6 border-white/12 hover:bg-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-sm text-white">
                      <Icon className="w-4 h-4 text-orange-200" />
                      {tierCfg.name}
                    </span>
                    {active && (
                      <span className="w-5 h-5 rounded-full bg-white text-[#1f1206] flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/70">{tierCfg.subtitle}</p>
                  <ul className="space-y-1 text-[11px] text-white/65">
                    {tierCfg.highlights.map((h) => (
                      <li key={h}>• {h}</li>
                    ))}
                  </ul>
                </div>
                <div className="pt-2 border-t border-white/10 text-xs">
                  <span className="text-white/55">Est. per room/night: </span>
                  <strong className="text-white">
                    ₹{nMin.toLocaleString('en-IN')} – ₹{nMax.toLocaleString('en-IN')}
                  </strong>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Three-Plan Budget Comparison */}
      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-white/65">
          Budget Comparison ({nights} night{nights === 1 ? '' : 's'} · {rooms} room{rooms === 1 ? '' : 's'} · {travelers} traveler{travelers === 1 ? '' : 's'})
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {allPlans.map((plan) => {
            const isActive = plan.tier.id === selectedStay;
            const diff = plan.total - activeBudget.total;
            const fitsMax = maxBudget !== null ? plan.total <= maxBudget : null;
            return (
              <button
                key={plan.tier.id}
                type="button"
                onClick={() => setSelectedStay(plan.tier.id)}
                className={`rounded-2xl p-3.5 text-left border transition cursor-pointer ${
                  isActive
                    ? 'bg-white/12 border-orange-300/75'
                    : 'bg-white/4 border-white/10 hover:bg-white/8'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white">{plan.tier.name} Plan</span>
                  {fitsMax !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        fitsMax
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : 'bg-rose-500/25 text-rose-200'
                      }`}
                    >
                      {fitsMax ? 'Within Max' : 'Over Max'}
                    </span>
                  )}
                </div>
                <p className="text-xl font-extrabold text-white mt-1">
                  ₹{plan.total.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-white/60">
                  ₹{plan.perPerson.toLocaleString('en-IN')} / person
                  {!isActive && (
                    <span className={diff > 0 ? ' text-amber-200' : ' text-emerald-200'}>
                      {' '}· {diff > 0 ? `+₹${diff.toLocaleString('en-IN')}` : `-₹${Math.abs(diff).toLocaleString('en-IN')}`} vs selected
                    </span>
                  )}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Over-Budget Warning & Smart Saving Suggestions */}
      {isOverMaxBudget && maxBudget !== null && (
        <div className="rounded-2xl bg-rose-500/12 border border-rose-400/40 p-4 space-y-2 text-xs text-rose-50">
          <p className="font-bold text-sm flex items-center gap-2 text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Estimated total (₹{activeBudget.total.toLocaleString('en-IN')}) exceeds your ₹{maxBudget.toLocaleString('en-IN')} maximum budget by ₹{budgetOverBy.toLocaleString('en-IN')}.
          </p>
          <p className="text-rose-100/80">Your budget will not be silently increased. Ways to save:</p>
          <ul className="space-y-1 text-rose-50/90">
            {savingSuggestions.map((tip) => (
              <li key={tip}>• {tip}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Detailed Itemized Breakdown + Action Buttons */}
      <div className="rounded-2xl bg-orange-500/12 border border-orange-300/30 p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-200">
              {activeBudget.tier.name} — Estimated Breakdown (INR)
            </p>
            <p className="text-3xl font-extrabold text-white">
              ₹{activeBudget.total.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-white/70">
              ~₹{activeBudget.perPerson.toLocaleString('en-IN')} per person · Estimated values (not live booking quotes)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const titleDest = destPlace?.displayName || destText;
                const routeLine =
                  originPlace && destPlace
                    ? `${originPlace.displayName} → ${destPlace.displayName} (${routeInfo?.distanceKm} km, ${travelMode})`
                    : titleDest;
                addLibraryItem({
                  contentType: 'travel',
                  title: `${nights}N/${days}D ${activeBudget.tier.name}: ${titleDest}`,
                  summary: `${routeLine} · ${travelers} traveler(s), ${rooms} room(s) · Est. ₹${activeBudget.total.toLocaleString('en-IN')}`,
                  body:
                    aiPlan ||
                    `Route: ${routeLine}\nDates: ${startDate} to ${endDate}\nStay: ${activeBudget.tier.name} (${rooms} room(s), ${nights} night(s))\nTravelers: ${travelers}\nMode: ${travelMode}\nAccommodation: ₹${activeBudget.accommodation.toLocaleString('en-IN')}\nTransport: ₹${activeBudget.transport.toLocaleString('en-IN')}\nFood: ₹${activeBudget.food.toLocaleString('en-IN')}\nLocal Transport: ₹${activeBudget.localTransport.toLocaleString('en-IN')}\nActivities: ₹${activeBudget.activities.toLocaleString('en-IN')}\nOther: ₹${activeBudget.other.toLocaleString('en-IN')}\nTotal Est.: ₹${activeBudget.total.toLocaleString('en-IN')} (₹${activeBudget.perPerson.toLocaleString('en-IN')}/person)`,
                  tags: ['travel', activeBudget.tier.id, travelMode],
                });
                setSaved(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
            >
              {saved ? <BookmarkCheck className="w-4 h-4 text-emerald-300" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{saved ? t('common.savedLibrary') : t('common.saveLibrary')}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={generateItinerary}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-gradient-to-r from-amber-300 to-orange-500 text-[#361202] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
              <span>Generate AI Itinerary</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-white/12 text-xs">
          {[
            ['Accommodation', activeBudget.accommodation],
            [`Transport (${travelMode})`, activeBudget.transport],
            ['Food & Dining', activeBudget.food],
            ['Local Transit', activeBudget.localTransport],
            ['Sightseeing', activeBudget.activities],
            ['Other / Misc', activeBudget.other],
          ].map(([label, amount]) => (
            <div key={String(label)} className="rounded-xl bg-black/25 p-2.5 space-y-0.5">
              <p className="text-[10px] text-white/55 truncate">{label}</p>
              <p className="font-bold text-white">
                {amount === 0 && String(label).startsWith('Transport') && !routeInfo
                  ? 'Select origin'
                  : `₹${Number(amount).toLocaleString('en-IN')}`}
              </p>
            </div>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{error}</p>}
      {aiPlan && (
        <div className="rounded-2xl bg-white/8 border border-orange-300/30 p-4 text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
          {aiPlan}
        </div>
      )}
    </div>
  );
};

/* ---------------- 12. AI LEARNING ASSISTANT ---------------- */
const FLASHCARDS = [
  { q: 'What is Row Level Security (RLS)?', a: 'A database rule in PostgreSQL that ensures each user can only read or modify their own permitted rows.' },
  { q: 'Why keep API keys server-side?', a: 'Anything shipped to frontend JavaScript can be inspected by anyone; Edge Functions keep secrets private.' },
  { q: 'What is the Pomodoro study method?', a: 'Work in focused 25-minute intervals followed by a 5-minute break to maintain clarity and reduce fatigue.' },
];

export const LearningTool: React.FC = () => {
  const { language, addLibraryItem, t } = useApp();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<'Beginner' | 'Senior-Friendly' | 'Intermediate' | 'Advanced'>('Beginner');
  const [explanation, setExplanation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState(false);

  const askTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    setSaved(false);
    const res = await callLifewiseAI({
      task: 'learn',
      prompt: `Explain "${topic}" at a ${level} reading level. Use clear analogies, bullet-point summary, and 2 quick self-check questions.`,
      language,
    });
    setLoading(false);
    if (res.ok && res.text) setExplanation(res.text);
    else setError(res.error || 'AI tutor requires VITE_AI_ENDPOINT.');
  };

  return (
    <div className="space-y-5">
      <form onSubmit={askTutor} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(['Beginner', 'Senior-Friendly', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevel(lvl)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                level === lvl ? 'bg-orange-400 text-[#361202]' : 'bg-white/8 text-white/75 hover:bg-white/15'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="What would you like to learn? (e.g., UPI safety, solar panels, photosynthesis)"
            className="flex-1 rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-orange-300/60"
          />
          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 bg-gradient-to-r from-amber-300 to-orange-500 text-[#361202] font-bold text-sm cursor-pointer disabled:opacity-40"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Explain</span>
          </button>
        </div>
      </form>

      {error && <p className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{error}</p>}
      {explanation && (
        <div className="rounded-2xl bg-white/8 border border-orange-300/30 p-4 space-y-3">
          <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">{explanation}</p>
          <button
            type="button"
            onClick={() => {
              addLibraryItem({
                contentType: 'learning',
                title: `Study Note: ${topic}`,
                summary: explanation.slice(0, 150),
                body: explanation,
                tags: ['learning', level.toLowerCase()],
              });
              setSaved(true);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-300 cursor-pointer"
          >
            {saved ? <BookmarkCheck className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            <span>{saved ? t('common.savedLibrary') : t('common.saveLibrary')}</span>
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-white/65 flex items-center gap-1.5">
          <GraduationCap className="w-4 h-4 text-orange-300" /> Interactive Study Flashcards (Tap to Flip)
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {FLASHCARDS.map((card, i) => (
            <button
              key={card.q}
              type="button"
              onClick={() => setFlipped((prev) => ({ ...prev, [i]: !prev[i] }))}
              className={`rounded-2xl p-4 text-left border transition min-h-[120px] flex flex-col justify-between cursor-pointer ${
                flipped[i]
                  ? 'bg-orange-500/18 border-orange-300/45 text-orange-50'
                  : 'bg-white/6 border-white/12 text-white hover:bg-white/10'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-200/80">
                {flipped[i] ? 'Answer' : 'Question'}
              </span>
              <p className="text-sm font-medium mt-2 leading-relaxed">{flipped[i] ? card.a : card.q}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
