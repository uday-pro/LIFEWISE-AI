import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  History,
  Link2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  INDIAN_RETAILERS,
  addPriceObservationOnly,
  addSavedProductAndObservation,
  buildRetailerSearchLinks,
  createUserPriceAlert,
  deletePriceObservation,
  deleteRetailerLink,
  deleteSavedProduct,
  deleteUserPriceAlert,
  formatINR,
  getExternalPriceHistoryLinks,
  loadAllPriceFinderData,
  normalizeModelKey,
  parseRetailerProductUrl,
  parseVariantDetails,
  type ParsedProductLink,
  type PriceAlertRecord,
  type PriceObservationRecord,
  type RetailerLinkRecord,
  type SavedProductRecord,
} from '../services/priceFinderService';

const EXAMPLE_SEARCHES = [
  'Vivo V17 12GB',
  'iPhone 17',
  'Samsung Galaxy S25',
  'HP Pavilion laptop',
  'Lenovo IdeaPad',
  'Sony headphones',
];

/**
 * Real SVG Price History Graph built strictly from user-submitted price observations.
 * Never fabricates 30-day or 1-year trends.
 */
const PriceHistoryGraph: React.FC<{ points: PriceObservationRecord[] }> = ({ points }) => {
  const sorted = useMemo(
    () => [...points].sort((a, b) => a.observed_at.localeCompare(b.observed_at)),
    [points]
  );

  if (sorted.length < 2) {
    return (
      <div className="rounded-xl bg-black/25 border border-white/10 p-4 text-center text-xs text-white/60">
        Only {sorted.length} saved observation so far. Add at least 2 dated price observations to display a real trend graph.
      </div>
    );
  }

  const width = 560;
  const height = 165;
  const padX = 50;
  const padY = 22;
  const prices = sorted.map((p) => Number(p.price));
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = Math.max(1, maxP - minP);

  const coords = sorted.map((p, i) => ({
    x: padX + (i / (sorted.length - 1)) * (width - padX * 2),
    y: height - padY - ((Number(p.price) - minP) / range) * (height - padY * 2),
    obs: p,
  }));

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="rounded-xl bg-black/30 border border-white/10 p-3 overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[320px] h-40" role="img" aria-label="User-submitted price history graph">
        <defs>
          <linearGradient id="pfArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c084fc" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#c084fc" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 4" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="rgba(255,255,255,0.16)" />
        <text x={4} y={padY + 4} fill="rgba(255,255,255,0.55)" fontSize="10">{formatINR(maxP)}</text>
        <text x={4} y={height - padY + 4} fill="rgba(52,211,153,0.9)" fontSize="10">{formatINR(minP)}</text>
        <path d={areaPath} fill="url(#pfArea)" />
        <path d={linePath} fill="none" stroke="#c084fc" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c) => (
          <g key={c.obs.id}>
            <circle cx={c.x} cy={c.y} r="4.5" fill="#2dd4bf" stroke="#0f172a" strokeWidth="1.5" />
            <title>{`${c.obs.retailer}: ${formatINR(c.obs.price)} on ${new Date(c.obs.observed_at).toLocaleDateString()}`}</title>
          </g>
        ))}
        <text x={padX} y={height - 4} fill="rgba(255,255,255,0.45)" fontSize="9">
          {new Date(sorted[0].observed_at).toLocaleDateString()}
        </text>
        <text x={width - padX} y={height - 4} textAnchor="end" fill="rgba(255,255,255,0.45)" fontSize="9">
          {new Date(sorted[sorted.length - 1].observed_at).toLocaleDateString()}
        </text>
      </svg>
    </div>
  );
};

/**
 * Clean, Fast, Image-Free Smart Price Finder.
 * - ZERO product images, ZERO galleries, ZERO image-loading placeholders.
 * - Preserves the exact brand, model & specs entered by the user.
 * - Direct clickable search links for Amazon India, Flipkart, Croma, Reliance Digital, Vijay Sales + Google Search.
 * - Never invents prices, discounts, availability, or unrelated model recommendations.
 * - Keeps real Supabase-backed Watchlist, Product Link Saver, Observations & Price History Graph.
 */
export const PriceFinderTool: React.FC = () => {
  const { user, isSupabaseConfigured, addLibraryItem, triggerRobotCelebrate } = useApp();

  const [tab, setTab] = useState<'search' | 'link' | 'history' | 'saved'>('search');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  const [savedProducts, setSavedProducts] = useState<SavedProductRecord[]>([]);
  const [retailerLinks, setRetailerLinks] = useState<RetailerLinkRecord[]>([]);
  const [observations, setObservations] = useState<PriceObservationRecord[]>([]);
  const [alerts, setAlerts] = useState<PriceAlertRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [logModal, setLogModal] = useState<{
    title: string;
    retailer: string;
    productUrl: string;
    price: string;
    ram: string;
    storage: string;
    color: string;
    notes: string;
    saveAlertTarget: string;
    productId?: string | null;
  } | null>(null);

  const [linkInput, setLinkInput] = useState('');
  const [parsedLink, setParsedLink] = useState<ParsedProductLink | null>(null);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkPrice, setLinkPrice] = useState('');
  const [linkRam, setLinkRam] = useState('');
  const [linkStorage, setLinkStorage] = useState('');
  const [linkColor, setLinkColor] = useState('');

  const [selectedHistoryKey, setSelectedHistoryKey] = useState<string>('all');

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    loadAllPriceFinderData(user?.id ?? null).then((d) => {
      setSavedProducts(d.savedProducts);
      setRetailerLinks(d.retailerLinks);
      setObservations(d.observations);
      setAlerts(d.alerts);
    });
  }, [user?.id]);

  // Only keep retailers with valid https:// search URLs
  const retailerCards = useMemo(() => {
    if (!activeQuery.trim()) return [];
    return buildRetailerSearchLinks(activeQuery).filter((r) => /^https:\/\//i.test(r.searchUrl));
  }, [activeQuery]);

  const queryVariant = useMemo(() => parseVariantDetails(activeQuery), [activeQuery]);
  const queryModelKey = useMemo(() => normalizeModelKey(activeQuery), [activeQuery]);
  const externalHistoryForQuery = useMemo(
    () => (activeQuery.trim() ? getExternalPriceHistoryLinks({ query: activeQuery }) : []),
    [activeQuery]
  );

  // Latest user-submitted observation per retailer for the exact model & variant
  const latestByRetailer = useMemo(() => {
    const map = new Map<string, PriceObservationRecord>();
    if (!activeQuery.trim()) return map;
    for (const obs of observations) {
      if (obs.model_key === queryModelKey) {
        const existing = map.get(obs.retailer);
        if (!existing || obs.observed_at > existing.observed_at) {
          map.set(obs.retailer, obs);
        }
      }
    }
    return map;
  }, [observations, queryModelKey, activeQuery]);

  const historyGroups = useMemo(() => {
    const map = new Map<string, { label: string; variant: string; points: PriceObservationRecord[] }>();
    for (const o of observations) {
      const exactKey = `${o.model_key}__${o.variant || 'Standard'}`;
      const existing = map.get(exactKey) || {
        label: o.product_title,
        variant: o.variant || 'Standard',
        points: [],
      };
      existing.points.push(o);
      map.set(exactKey, existing);
    }
    return Array.from(map.entries()).map(([key, g]) => {
      const sorted = [...g.points].sort((a, b) => a.observed_at.localeCompare(b.observed_at));
      const nums = sorted.map((p) => Number(p.price));
      return {
        key,
        ...g,
        sorted,
        min: Math.min(...nums),
        max: Math.max(...nums),
        avg: nums.reduce((s, n) => s + n, 0) / nums.length,
        last: sorted[sorted.length - 1],
      };
    });
  }, [observations]);

  const activeGroup = useMemo(() => {
    if (!historyGroups.length) return null;
    if (selectedHistoryKey === 'all') return historyGroups[0];
    return historyGroups.find((g) => g.key === selectedHistoryKey) || historyGroups[0];
  }, [historyGroups, selectedHistoryKey]);

  const openLogModal = (retailer: string, productUrl: string, title = activeQuery, productId?: string | null) => {
    const v = parseVariantDetails(title);
    setLogModal({
      title,
      retailer,
      productUrl,
      price: '',
      ram: v.ram || '',
      storage: v.storage || '',
      color: v.color || '',
      notes: '',
      saveAlertTarget: '',
      productId: productId ?? null,
    });
  };

  const handleSaveObservation = async () => {
    if (!logModal) return;
    const priceNum = Number(logModal.price);
    if (!logModal.title.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      notify('Enter a valid product name and price greater than 0.');
      return;
    }
    const brand = parseVariantDetails(logModal.title).brand;
    const variantStr = [logModal.ram ? `${logModal.ram} RAM` : null, logModal.storage || null, logModal.color || null]
      .filter(Boolean)
      .join(' · ') || 'Standard';
    const modelKey = normalizeModelKey(`${logModal.title} ${logModal.ram} ${logModal.storage} ${logModal.color}`);

    if (logModal.productId) {
      const obs = await addPriceObservationOnly(user?.id ?? null, {
        productId: logModal.productId,
        productTitle: logModal.title,
        brand,
        modelKey,
        variant: variantStr,
        ram: logModal.ram || null,
        storage: logModal.storage || null,
        color: logModal.color || null,
        retailer: logModal.retailer,
        price: priceNum,
        productUrl: logModal.productUrl,
        notes: logModal.notes || undefined,
      });
      setObservations((prev) => [obs, ...prev]);
    } else {
      const res = await addSavedProductAndObservation(user?.id ?? null, {
        title: logModal.title,
        retailer: logModal.retailer,
        price: priceNum,
        productUrl: logModal.productUrl,
        brand,
        ram: logModal.ram || null,
        storage: logModal.storage || null,
        color: logModal.color || null,
        notes: logModal.notes || undefined,
      });
      setSavedProducts((prev) => [res.product, ...prev]);
      setObservations((prev) => [res.observation, ...prev]);
      addLibraryItem({
        contentType: 'note',
        title: `Price Watch: ${res.product.title.slice(0, 56)}`,
        summary: `${res.product.retailer} · ${formatINR(res.product.current_price)} (User-Submitted)`,
        body: `Retailer: ${res.product.retailer}\nPrice: ${formatINR(res.product.current_price)}\nVariant: ${res.product.variant}\nLink: ${res.product.product_url}`,
        tags: ['price-finder', 'user-submitted'],
      });
    }

    if (logModal.saveAlertTarget) {
      const targetNum = Number(logModal.saveAlertTarget);
      if (Number.isFinite(targetNum) && targetNum > 0) {
        const alert = await createUserPriceAlert(user?.id ?? null, {
          query: logModal.title,
          model_key: modelKey,
          variant: variantStr,
          target_price: targetNum,
          retailer: logModal.retailer,
          last_checked_price: priceNum,
        });
        setAlerts((prev) => [alert, ...prev]);
      }
    }

    setLogModal(null);
    triggerRobotCelebrate();
    notify(`Saved ${formatINR(priceNum)} (${logModal.retailer}) to your price history.`);
  };

  const handleAnalyzeLink = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseRetailerProductUrl(linkInput);
    setParsedLink(res);
    if (res.valid) {
      setLinkTitle(res.suggestedTitle);
      setLinkRam(res.variant.ram || '');
      setLinkStorage(res.variant.storage || '');
      setLinkColor(res.variant.color || '');
      setLinkPrice('');
    }
  };

  const handleSaveParsedLink = async () => {
    if (!parsedLink?.valid) return;
    const priceNum = Number(linkPrice);
    if (!linkTitle.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      notify('Enter the exact product name and current price from the retailer page.');
      return;
    }
    const res = await addSavedProductAndObservation(user?.id ?? null, {
      title: linkTitle,
      retailer: parsedLink.retailer,
      retailerDomain: parsedLink.domain,
      price: priceNum,
      productUrl: parsedLink.normalizedUrl,
      asin: parsedLink.asin,
      brand: parsedLink.variant.brand,
      ram: linkRam || null,
      storage: linkStorage || null,
      color: linkColor || null,
      saveLink: true,
    });
    setSavedProducts((prev) => [res.product, ...prev]);
    setObservations((prev) => [res.observation, ...prev]);
    if (res.link) setRetailerLinks((prev) => [res.link!, ...prev]);
    setLinkInput('');
    setParsedLink(null);
    triggerRobotCelebrate();
    notify(`Saved product link & price (${formatINR(priceNum)}) from ${res.product.retailer}.`);
    setTab('saved');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-purple-500/12 border border-purple-300/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-purple-100">
          <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>
            <strong>Clean Retailer Search:</strong> Preserves your exact model &amp; specs with direct links — no product photos, no fake prices, no API keys.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-purple-200/80">
          {isSupabaseConfigured && user ? 'Cloud Synced' : 'Local Mode'}
        </span>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-500/20 border border-emerald-300/40 px-4 py-2.5 text-xs font-semibold text-emerald-100 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-white/6 p-1 border border-white/10">
        {[
          { id: 'search' as const, label: 'Retailer Search', icon: Search },
          { id: 'link' as const, label: 'Save Product Link', icon: Link2 },
          { id: 'history' as const, label: `Price History (${observations.length})`, icon: History },
          { id: 'saved' as const, label: `Saved & Alerts (${savedProducts.length + alerts.length})`, icon: BookmarkCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-gradient-to-r from-purple-400 to-indigo-400 text-[#180a2e]'
                  : 'text-white/70 hover:text-white hover:bg-white/8'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- TAB 1: CLEAN RETAILER SEARCH (NO IMAGES) ---------------- */}
      {tab === 'search' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchInput.trim().length >= 2) setActiveQuery(searchInput.trim());
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-purple-200/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search exact product, brand or model (e.g., Vivo V17 12GB)..."
                className="w-full rounded-xl bg-white/8 border border-white/15 pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-purple-300/65"
              />
            </div>
            <button
              type="submit"
              disabled={searchInput.trim().length < 2}
              className="rounded-xl bg-gradient-to-r from-purple-400 to-indigo-400 text-[#180a2e] font-bold text-sm px-6 py-3 cursor-pointer disabled:opacity-50"
            >
              Search Retailers
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] font-semibold text-white/50 mr-1">Examples:</span>
            {EXAMPLE_SEARCHES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setSearchInput(ex);
                  setActiveQuery(ex);
                }}
                className={`rounded-full border px-3 py-1 text-xs cursor-pointer transition ${
                  activeQuery === ex
                    ? 'bg-purple-400/25 border-purple-300/50 text-white'
                    : 'bg-white/7 border-white/12 text-white/75 hover:bg-white/14'
                }`}
              >
                {ex}
              </button>
            ))}
          </div>

          {activeQuery ? (
            <div className="space-y-4">
              {/* Exact Search Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Search results for <span className="text-purple-200">{activeQuery}</span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mt-1 text-[10px]">
                    {queryVariant.brand && <span className="rounded bg-white/10 px-2 py-0.5 text-white/85">Brand: {queryVariant.brand}</span>}
                    {queryVariant.ram && <span className="rounded bg-white/10 px-2 py-0.5 text-cyan-200">RAM: {queryVariant.ram}</span>}
                    {queryVariant.storage && <span className="rounded bg-white/10 px-2 py-0.5 text-emerald-200">Storage: {queryVariant.storage}</span>}
                    {queryVariant.color && <span className="rounded bg-white/10 px-2 py-0.5 text-amber-200">Colour: {queryVariant.color}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openLogModal('Amazon India', retailerCards[0]?.searchUrl || 'https://www.amazon.in/', activeQuery)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Log Observed Price
                </button>
              </div>

              {/* Clean Text-Only Retailer Link Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {retailerCards.map((card) => {
                  const savedObs = latestByRetailer.get(card.name);
                  return (
                    <div
                      key={card.id}
                      className="rounded-2xl bg-white/6 border border-white/12 hover:border-purple-300/45 p-4 flex items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-10 h-10 rounded-xl border flex items-center justify-center font-extrabold text-sm shrink-0 ${card.accentBg} ${card.accentText} ${card.accentBorder}`}>
                          {card.shortCode}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{card.name}</p>
                          {savedObs ? (
                            <p className="text-xs font-semibold text-emerald-300">
                              {formatINR(savedObs.price, savedObs.currency)}{' '}
                              <span className="text-[10px] font-normal text-white/55">
                                (User-saved {new Date(savedObs.observed_at).toLocaleDateString()})
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-white/55 truncate">Search this product</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={card.searchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-400 to-indigo-400 text-[#180a2e] font-bold text-xs px-3.5 py-2 hover:opacity-95 transition"
                        >
                          <span>Search</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {!card.isGeneralWebSearch && (
                          <button
                            type="button"
                            onClick={() => openLogModal(card.name, card.searchUrl, activeQuery)}
                            title="Log price you saw"
                            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 px-2.5 py-2 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Log
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* External Price History Lookup */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white">Check External Price History</p>
                  <p className="text-[11px] text-white/55">
                    Third-party services (not LIFEWISE AI data). Paste your retailer link there if needed.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {externalHistoryForQuery.map((ext) => (
                    <a
                      key={ext.name}
                      href={ext.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 px-3 py-1.5 text-xs font-semibold text-purple-100"
                    >
                      <span>{ext.name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/4 border border-white/10 p-8 text-center space-y-2">
              <Search className="w-8 h-8 mx-auto text-purple-300/65" />
              <p className="text-sm font-bold text-white">Search any phone, laptop, tablet or electronic model</p>
              <p className="text-xs text-white/55 max-w-md mx-auto">
                Enter your exact brand, model and specs to get direct search links across Amazon India, Flipkart, Croma, Reliance Digital, and Vijay Sales — zero clutter, zero fake prices.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: PASTE PRODUCT LINK ---------------- */}
      {tab === 'link' && (
        <div className="space-y-4">
          <form onSubmit={handleAnalyzeLink} className="space-y-3">
            <label className="block text-xs font-bold text-purple-100">
              Paste an Amazon / Flipkart / other retailer product link
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://www.amazon.in/dp/... or https://www.flipkart.com/..."
                className="flex-1 rounded-xl bg-white/8 border border-white/15 px-3.5 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-purple-300/65"
              />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-purple-400 to-indigo-400 text-[#180a2e] font-bold text-sm px-5 py-3 cursor-pointer"
              >
                Check Link
              </button>
            </div>
          </form>

          {parsedLink && !parsedLink.valid && (
            <div className="rounded-2xl bg-rose-500/14 border border-rose-400/35 p-4 flex items-center gap-2.5 text-xs text-rose-100">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{parsedLink.error}</span>
            </div>
          )}

          {parsedLink && parsedLink.valid && (
            <div className="rounded-2xl bg-white/6 border border-purple-300/35 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                    Valid {parsedLink.retailer} Link
                  </span>
                  {parsedLink.asin && <span className="ml-2 text-[11px] text-white/60">ASIN: {parsedLink.asin}</span>}
                </div>
                <a
                  href={parsedLink.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Open on {parsedLink.retailer} <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-white/60 mb-1">Exact Product Name</label>
                  <input value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-white/60 mb-1">Current Price on Retailer (₹) *</label>
                  <input type="number" value={linkPrice} onChange={(e) => setLinkPrice(e.target.value)} placeholder="Enter observed price" className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-white/60 mb-1">RAM</label>
                  <input value={linkRam} onChange={(e) => setLinkRam(e.target.value)} placeholder="12GB" className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-white/60 mb-1">Storage</label>
                  <input value={linkStorage} onChange={(e) => setLinkStorage(e.target.value)} placeholder="256GB" className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-white/60 mb-1">Colour</label>
                  <input value={linkColor} onChange={(e) => setLinkColor(e.target.value)} placeholder="Black" className="w-full rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white" />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleSaveParsedLink}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-[#04211b] font-bold text-xs px-5 py-2.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Save Link &amp; Price
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: REAL PRICE HISTORY ---------------- */}
      {tab === 'history' && (
        <div className="space-y-4">
          {historyGroups.length === 0 ? (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-8 text-center space-y-2">
              <History className="w-8 h-8 mx-auto text-purple-300/70" />
              <p className="text-sm font-bold text-white">No Price Observations Yet</p>
              <p className="text-xs text-white/55">Log prices after checking retailers to see real recorded trends here.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {historyGroups.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setSelectedHistoryKey(g.key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                      activeGroup?.key === g.key ? 'bg-purple-400 text-[#180a2e]' : 'bg-white/8 text-white/75'
                    }`}
                  >
                    {g.label} · {g.variant}
                  </button>
                ))}
              </div>
              {activeGroup && (
                <div className="rounded-2xl bg-white/6 border border-white/12 p-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="rounded-xl bg-black/25 p-3"><p className="text-white/50">Lowest</p><p className="text-base font-extrabold text-emerald-300">{formatINR(activeGroup.min)}</p></div>
                    <div className="rounded-xl bg-black/25 p-3"><p className="text-white/50">Highest</p><p className="text-base font-extrabold text-rose-300">{formatINR(activeGroup.max)}</p></div>
                    <div className="rounded-xl bg-black/25 p-3"><p className="text-white/50">Average</p><p className="text-base font-extrabold text-purple-200">{formatINR(activeGroup.avg)}</p></div>
                    <div className="rounded-xl bg-black/25 p-3"><p className="text-white/50">Latest</p><p className="text-base font-extrabold text-white">{formatINR(activeGroup.last.price)}</p></div>
                  </div>
                  <PriceHistoryGraph points={activeGroup.sorted} />
                  <div className="space-y-2">
                    {activeGroup.sorted.slice().reverse().map((obs) => (
                      <div key={obs.id} className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-white">{formatINR(obs.price, obs.currency)} <span className="font-normal text-white/60">at {obs.retailer}</span></p>
                          <p className="text-[10px] text-white/50">{new Date(obs.observed_at).toLocaleString()} · User-submitted</p>
                        </div>
                        <button type="button" onClick={async () => { await deletePriceObservation(user?.id ?? null, obs.id); setObservations((p) => p.filter((x) => x.id !== obs.id)); }} className="p-1.5 text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete observation">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ---------------- TAB 4: SAVED & ALERTS ---------------- */}
      {tab === 'saved' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2"><BookmarkCheck className="w-4 h-4 text-purple-300" /> Saved Products ({savedProducts.length})</h4>
            {savedProducts.length === 0 ? (
              <p className="rounded-2xl bg-white/4 border border-white/10 p-6 text-xs text-white/55 text-center">No saved products yet.</p>
            ) : (
              savedProducts.map((p) => (
                <div key={p.id} className="rounded-2xl bg-white/6 border border-white/12 p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">{p.title}</p>
                      <p className="text-[11px] text-purple-200">{p.retailer} · {p.variant || 'Standard'}</p>
                      <p className="text-sm font-extrabold text-emerald-300">{formatINR(p.current_price, p.currency)}</p>
                    </div>
                    <button type="button" onClick={async () => { await deleteSavedProduct(user?.id ?? null, p.id); setSavedProducts((prev) => prev.filter((x) => x.id !== p.id)); }} className="p-1.5 text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete product">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <a href={p.product_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/18 px-2.5 py-1 text-[11px] text-white">Open Retailer <ExternalLink className="w-3 h-3" /></a>
                    <button type="button" onClick={() => openLogModal(p.retailer, p.product_url, p.title, p.id)} className="rounded-lg bg-purple-400/20 hover:bg-purple-400/30 border border-purple-300/35 px-2.5 py-1 text-[11px] text-purple-100 cursor-pointer">+ Log New Price</button>
                  </div>
                </div>
              ))
            )}
            {retailerLinks.length > 0 && (
              <div className="space-y-2 pt-2">
                <h5 className="text-xs font-bold text-white/75 flex items-center gap-1.5"><Link2 className="w-3.5 h-3.5 text-cyan-300" /> Saved Links ({retailerLinks.length})</h5>
                {retailerLinks.map((lnk) => (
                  <div key={lnk.id} className="rounded-xl bg-white/4 border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <a href={lnk.product_url} target="_blank" rel="noopener noreferrer" className="truncate text-cyan-200 hover:underline">{lnk.retailer}: {lnk.extracted_title || lnk.product_url}</a>
                    <button type="button" onClick={async () => { await deleteRetailerLink(user?.id ?? null, lnk.id); setRetailerLinks((prev) => prev.filter((x) => x.id !== lnk.id)); }} className="p-1 text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete link"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2"><BellRing className="w-4 h-4 text-amber-300" /> Price Alerts ({alerts.length})</h4>
            {alerts.length === 0 ? (
              <p className="rounded-2xl bg-white/4 border border-white/10 p-6 text-xs text-white/55 text-center">No alerts set.</p>
            ) : (
              alerts.map((a) => (
                <div key={a.id} className="rounded-2xl bg-white/6 border border-white/12 p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">{a.query}</p>
                    <p className="text-[11px] text-white/60">Target: <strong className="text-amber-200">{formatINR(a.target_price, a.currency)}</strong></p>
                    {a.last_checked_price && a.last_checked_price <= a.target_price && (
                      <span className="inline-flex items-center gap-1 mt-1 rounded-full bg-emerald-400/20 text-emerald-200 px-2 py-0.5 text-[10px] font-bold"><TrendingDown className="w-3 h-3" /> Target Reached</span>
                    )}
                  </div>
                  <button type="button" onClick={async () => { await deleteUserPriceAlert(user?.id ?? null, a.id); setAlerts((prev) => prev.filter((x) => x.id !== a.id)); }} className="p-1.5 text-white/40 hover:text-rose-300 cursor-pointer" aria-label="Delete alert"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Log Observation Modal */}
      {logModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="lw-glass-dark rounded-2xl border border-purple-300/35 p-5 max-w-md w-full space-y-3.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Log Observed Price</h4>
              <button type="button" onClick={() => setLogModal(null)} className="text-white/60 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="col-span-2">
                <label className="block text-white/60 mb-1">Exact Product Name *</label>
                <input value={logModal.title} onChange={(e) => setLogModal({ ...logModal, title: e.target.value })} className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Retailer *</label>
                <select value={logModal.retailer} onChange={(e) => setLogModal({ ...logModal, retailer: e.target.value })} className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white">
                  {INDIAN_RETAILERS.map((r) => <option key={r} value={r} className="bg-slate-900">{r}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-white/60 mb-1">Price (₹) *</label>
                <input type="number" autoFocus value={logModal.price} onChange={(e) => setLogModal({ ...logModal, price: e.target.value })} placeholder="e.g. 24999" className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-white/60 mb-1">RAM</label>
                <input value={logModal.ram} onChange={(e) => setLogModal({ ...logModal, ram: e.target.value })} placeholder="12GB" className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Storage</label>
                <input value={logModal.storage} onChange={(e) => setLogModal({ ...logModal, storage: e.target.value })} placeholder="256GB" className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Colour</label>
                <input value={logModal.color} onChange={(e) => setLogModal({ ...logModal, color: e.target.value })} placeholder="Black" className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Target Alert (₹)</label>
                <input type="number" value={logModal.saveAlertTarget} onChange={(e) => setLogModal({ ...logModal, saveAlertTarget: e.target.value })} placeholder="Optional" className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLogModal(null)} className="rounded-xl px-4 py-2 text-xs bg-white/10 text-white cursor-pointer">Cancel</button>
              <button type="button" onClick={handleSaveObservation} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold bg-gradient-to-r from-emerald-400 to-teal-400 text-[#04211b] cursor-pointer"><Bell className="w-3.5 h-3.5" /> Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
